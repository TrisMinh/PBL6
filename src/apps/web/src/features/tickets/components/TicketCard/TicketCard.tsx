import { ticketStatusLabel } from "@/features/tickets/lib/ticketStatusLabel";
import { ticketCancellationAction } from "@/features/tickets/lib/ticketCancellationAction";
import { useEffect, useState, type ReactElement } from "react";
import { isMockApi } from "@/shared/api/config";
import { Link } from "react-router";
import { Info } from "@phosphor-icons/react/dist/csr/Info";
import { Prohibit } from "@phosphor-icons/react/dist/csr/Prohibit";

import ticketPerforation from "@/assets/tickets/ticket-perforation.svg";
import ticketQr from "@/assets/tickets/ticket-qr.png";
import ticketTimeline from "@/assets/tickets/ticket-timeline.svg";
import type { TicketDetail } from "@/features/tickets/types/ticketAccess";
import {
  ROUTES,
  bookingCancellationPath,
  ticketPath,
} from "@/shared/config/routes";
import { formatDateTime } from "@/shared/lib/formatDateTime";
import { formatCurrencyVnd } from "@/shared/lib/formatCurrencyVnd";
import { StatusBadge } from "@/shared/ui/StatusBadge/StatusBadge";
import { BrandLogo } from "@/shared/ui/BrandLogo/BrandLogo";

import "./TicketCard.css";

interface Props {
  ticket: TicketDetail;
  ticketCodes: readonly string[];
}
function TicketHeader({ ticket }: { ticket: TicketDetail }): ReactElement {
  return (
    <header className="ticket-card__header">
      <div className="ticket-card__brand">
        <BrandLogo placement="header" className="ticket-card__brand-logo" />
        <StatusBadge tone={ticket.status === "issued" ? "success" : "error"}>
          {ticketStatusLabel[ticket.status]}
        </StatusBadge>
        <span>
          Mã đặt vé <strong>{ticket.bookingCode}</strong>
        </span>
      </div>
      <h2>
        {ticket.trip.origin.displayName} → {ticket.trip.destination.displayName}
      </h2>
      <p>{formatDateTime(ticket.trip.departureTime, "EEEE, dd MMMM yyyy")}</p>
    </header>
  );
}
function TicketJourney({ ticket }: { ticket: TicketDetail }): ReactElement {
  return (
    <section className="ticket-card__journey" aria-label="Lộ trình">
      <h3>LỘ TRÌNH</h3>
      <div className="ticket-card__schedule">
        <div>
          <time dateTime={ticket.trip.departureTime}>
            {formatDateTime(ticket.trip.departureTime)}
          </time>
          <p>{ticket.trip.originStopName || ticket.trip.origin.name}</p>
          <span>{formatDateTime(ticket.trip.departureTime, "dd/MM/yyyy")}</span>
        </div>
        <div className="ticket-card__timeline" aria-hidden="true">
          <img src={ticketTimeline} alt="" />
        </div>
        <div>
          <time dateTime={ticket.trip.arrivalTime}>
            {formatDateTime(ticket.trip.arrivalTime)}
          </time>
          <p>
            {ticket.trip.destinationStopName || ticket.trip.destination.name}
          </p>
          <span>{formatDateTime(ticket.trip.arrivalTime, "dd/MM/yyyy")}</span>
        </div>
      </div>
    </section>
  );
}
function TicketFacts({ ticket }: { ticket: TicketDetail }): ReactElement {
  const facts = [
    ["Nhà xe khai thác", ticket.trip.operator.name],
    ["Ghế", ticket.seatCode],
    ["Hành khách", ticket.passenger.fullName],
    ["Giá vé", formatCurrencyVnd(ticket.fareVnd)],
    ["Điểm đón", ticket.trip.originStopName || ticket.trip.origin.name],
    [
      "Điểm trả",
      ticket.trip.destinationStopName || ticket.trip.destination.name,
    ],
  ];
  return (
    <dl className="ticket-card__facts">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
function TicketStub({ ticket }: { ticket: TicketDetail }): ReactElement {
  const [image, setImage] = useState<{ payload: string; url: string }>();
  const payload = ticket.qrPayload;
  const qr = image && image.payload === payload ? image.url : undefined;
  useEffect(() => {
    if (isMockApi || !payload) return;
    let active = true;
    import("qrcode")
      .then(({ toDataURL }) => toDataURL(payload, { width: 230, margin: 2 }))
      .then((url) => {
        if (active) setImage({ payload, url });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [payload]);
  return (
    <aside className="ticket-card__stub" aria-label="Mã vé và điều hướng">
      <img
        className="ticket-card__perforation"
        src={ticketPerforation}
        alt=""
        aria-hidden="true"
      />
      <figure className="ticket-card__marker">
        <span>MÃ VÉ ĐIỆN TỬ</span>
        {ticket.status === "issued" && (isMockApi || qr) ? (
          <img
            src={isMockApi ? ticketQr : qr}
            alt={
              isMockApi
                ? "Mã vé minh họa, không dùng để quét"
                : `Mã QR vé ${ticket.ticketCode}`
            }
            data-presentation-only={isMockApi ? "true" : undefined}
          />
        ) : (
          <div className="ticket-card__inactive">
            <Prohibit size={38} weight="duotone" aria-hidden />
          </div>
        )}
        <figcaption>
          {ticket.status === "issued"
            ? isMockApi
              ? "Minh họa mã vé — không dùng để quét"
              : ticket.qrPayload
                ? "Quét mã khi lên xe"
                : "Mã QR không khả dụng"
            : "Mã vé không còn hiệu lực"}
        </figcaption>
      </figure>
      <strong className="ticket-card__code">{ticket.ticketCode}</strong>
    </aside>
  );
}

function TicketActions({ ticket, ticketCodes }: Props): ReactElement {
  const action = ticketCancellationAction(ticket);
  return (
    <nav className="ticket-card__links" aria-label="Thao tác với vé">
      {ticketCodes
        .filter((code) => code !== ticket.ticketCode)
        .map((code) => (
          <Link key={code} to={ticketPath(code)}>
            Xem vé {code}
          </Link>
        ))}
      <Link className="ticket-card__lookup-action" to={ROUTES.ticketLookup}>
        Tra cứu vé khác
      </Link>
      {action === "cancel" && (
        <Link
          className="ticket-card__cancel-action"
          to={bookingCancellationPath(ticket.bookingCode)}
        >
          Hủy vé
        </Link>
      )}
    </nav>
  );
}
export function TicketCard(props: Props): ReactElement {
  return (
    <article
      className="ticket-card ticket-card--mock"
      data-status={props.ticket.status}
      aria-label={"Vé " + ticketStatusLabel[props.ticket.status].toLowerCase()}
    >
      <TicketHeader ticket={props.ticket} />
      <div className="ticket-card__body">
        <div className="ticket-card__content">
          <TicketJourney ticket={props.ticket} />
          <TicketFacts ticket={props.ticket} />
          {ticketCancellationAction(props.ticket) === "blocked" && (
            <div className="ticket-card__cancellation-note">
              <strong>Chưa thể hủy vé này</strong>
              <p>
                Đơn có khoản hoàn trước đó. Liên hệ hỗ trợ nếu bạn cần hủy thêm
                vé.
              </p>
            </div>
          )}
          {props.ticket.status === "issued" ? (
            <p className="ticket-card__boarding-tip">
              <Info size={15} aria-hidden />
              <span>Nên đến điểm đón sớm và mang giấy tờ cần thiết.</span>
            </p>
          ) : (
            <p className="ticket-card__notice">
              <Prohibit size={22} aria-hidden />
              <span>
                <strong>
                  Vé {ticketStatusLabel[props.ticket.status].toLowerCase()}
                </strong>
                Vé này không còn hiệu lực cho chuyến đi.
              </span>
            </p>
          )}
          <p className="ticket-card__policy">
            {isMockApi
              ? "Vé và thanh toán trong môi trường mô phỏng."
              : props.ticket.status === "issued"
                ? "Vui lòng chuẩn bị mã vé và giấy tờ khi lên xe."
                : null}
          </p>
        </div>
        <TicketStub ticket={props.ticket} />
      </div>
      <TicketActions {...props} />
    </article>
  );
}
