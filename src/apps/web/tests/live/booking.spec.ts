import { test, expect } from "@playwright/test";

test("live UI uses backend login, inventory, hold, booking and payment contracts", async ({
  page,
}) => {
  page.setDefaultTimeout(20000);
  const id = (n: number): string =>
    `019a3a71-0000-7000-8000-${String(n).padStart(12, "0")}`;
  const date = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  const trip = {
    id: id(1),
    organizationId: id(2),
    operatorName: "Nhà xe kiểm thử",
    busType: "SLEEPER",
    amenities: ["WIFI"],
    departureAt: `${date}T08:00:00+07:00`,
    arrivalAt: `${date}T12:00:00+07:00`,
    origin: "Hồ Chí Minh",
    destination: "Đà Lạt",
    fare: { amount: 200000, currency: "VND" },
    status: "SCHEDULED",
    sellable: true,
    availableSeatCount: 1,
    availabilityAsOf: new Date().toISOString(),
    rowVersion: 0,
    stops: [
      {
        id: id(3),
        name: "Bến đi",
        sequence: 0,
        offsetMinutes: 0,
        pickupAllowed: true,
        dropoffAllowed: false,
      },
      {
        id: id(4),
        name: "Bến đến",
        sequence: 1,
        offsetMinutes: 240,
        pickupAllowed: false,
        dropoffAllowed: true,
      },
    ],
  };
  const seat = {
    id: id(5),
    code: "1A",
    deck: 1,
    row: 1,
    column: 1,
    type: "STANDARD",
    status: "AVAILABLE",
    price: trip.fare,
    rowVersion: 0,
  };
  let bookingBody: Record<string, unknown> | undefined;
  const ticket = {
    id: id(10),
    publicCode: "TKT123456",
    bookingId: id(6),
    tripId: id(1),
    passengerName: "Khách Kiểm Thử",
    seatCode: "1A",
    status: "ISSUED",
    paymentChannel: "PREPAID",
    issuedAt: new Date().toISOString(),
    rowVersion: 0,
  };
  const hold = {
    holdToken: "actual-hold",
    tripId: id(1),
    status: "ACTIVE",
    seats: [seat],
    expiresAt: new Date(Date.now() + 600000).toISOString(),
    serverTime: new Date().toISOString(),
  };
  let held = false;
  let sawPayment = false;
  const unexpected: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      path = url.pathname;
    if (path === "/api/v1/auth/login") {
      expect(request.postDataJSON()).toEqual({
        identifier: "customer@example.com",
        password: "Password123",
      });
      return route.fulfill({
        json: {
          accessToken: "header.payload.signature",
          refreshToken: "refresh",
          tokenType: "Bearer",
          expiresIn: 3600,
          sessionId: id(8),
          user: { id: id(9), roles: ["CUSTOMER"] },
        },
      });
    }
    if (path === "/api/v1/notifications")
      return route.fulfill({ json: { items: [] } });
    if (path === `/api/v1/trips/${id(1)}/seat-holds/current`)
      return held
        ? route.fulfill({ json: hold })
        : route.fulfill({ status: 204 });
    if (path === "/api/v1/seat-holds/actual-hold")
      return route.fulfill({ json: hold });
    if (path === "/api/v1/tickets")
      return route.fulfill({
        json: { page: 0, size: 20, totalElements: 0, totalPages: 0, items: [] },
      });
    if (path === "/api/v1/explore/routes")
      return route.fulfill({
        json: [{ origin: trip.origin, destination: trip.destination }],
      });
    if (path === "/api/v1/trips") {
      expect(url.searchParams.get("cards")).toBe("true");
      if (url.searchParams.has("origin")) {
        expect(url.searchParams.get("origin")).toBe(trip.origin);
        expect(url.searchParams.get("destination")).toBe(trip.destination);
      }
      const { stops, ...card } = trip;
      return route.fulfill({
        json: {
          routeStops: { [id(6)]: stops },
          items: [{ ...card, routeId: id(6) }],
        },
      });
    }
    if (path === `/api/v1/trips/${id(1)}`) return route.fulfill({ json: trip });
    if (path === "/api/v1/trips/availability") {
      expect(url.searchParams.get("ids")).toBe(id(1));
      return route.fulfill({ json: { [id(1)]: 1 } });
    }
    if (path === `/api/v1/trips/${id(1)}/coupons`)
      return route.fulfill({ json: [] });
    if (path === "/api/v1/payment-methods")
      return route.fulfill({
        json: {
          provider: "SEPAY",
          configured: true,
          methods: ["BANK_TRANSFER"],
        },
      });
    if (path === "/api/v1/users/me")
      return route.fulfill({
        json: {
          id: id(9),
          fullName: "Khách Kiểm Thử",
          email: "customer@example.com",
          phone: "0901234567",
          phoneVerified: true,
          rowVersion: 0,
        },
      });
    expect(request.headers().authorization).toBe(
      "Bearer header.payload.signature",
    );
    if (path.endsWith("/seats"))
      return route.fulfill({ json: { tripId: id(1), seats: [seat] } });
    if (path.endsWith("/seat-holds")) {
      expect(request.postDataJSON()).toEqual({
        seatIds: [id(5)],
        pickupStopId: id(3),
        dropoffStopId: id(4),
      });
      held = true;
      return route.fulfill({ status: 201, json: hold });
    }
    if (path === "/api/v1/bookings") bookingBody = request.postDataJSON();
    const booking = {
      id: id(6),
      code: "BK123456789",
      customerId: id(9),
      tripId: id(1),
      status: sawPayment ? "PAID" : "PENDING_PAYMENT",
      paymentChannel: "PREPAID",
      total: 200000,
      currency: "VND",
      expiresAt: new Date(Date.now() + 600000).toISOString(),
      rowVersion: sawPayment ? 7 : 0,
      contact: {
        fullName: "Khách Kiểm Thử",
        email: "customer@example.com",
        phone: "0901234567",
      },
      items: [
        {
          seatId: id(5),
          fullName: "Khách Kiểm Thử",
          pickupStopId: id(3),
          dropoffStopId: id(4),
        },
      ],
    };
    if (
      path === "/api/v1/bookings" ||
      path === `/api/v1/bookings/${id(6)}` ||
      path === `/api/v1/bookings/by-code/${booking.code}`
    )
      return route.fulfill({
        status: request.method() === "POST" ? 201 : 200,
        json: booking,
      });
    if (path === `/api/v1/bookings/${id(6)}/tickets`)
      return route.fulfill({ json: sawPayment ? [ticket] : [] });
    if (path === `/api/v1/bookings/${id(6)}/payments`) {
      const payment = {
        id: id(7),
        bookingId: id(6),
        provider: "SEPAY",
        status: "SUCCEEDED",
        amount: 200000,
        currency: "VND",
      };
      if (request.method() === "GET")
        return route.fulfill({ json: sawPayment ? [payment] : [] });
      expect(request.method()).toBe("POST");
      expect(request.postDataJSON()).toMatchObject({
        provider: "SEPAY",
        method: "BANK_TRANSFER",
        returnUri: expect.stringContaining(
          "/payment/sepay/return?bookingId=" + id(6),
        ),
      });
      sawPayment = true;
      return route.fulfill({ status: 201, json: payment });
    }
    unexpected.push(path);
    await route.fulfill({ status: 404, json: {} });
  });
  await page.goto("/login", { waitUntil: "networkidle" });
  await page
    .getByLabel("Email hoặc số điện thoại")
    .fill("customer@example.com");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Password123");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Vé của tôi", exact: true }),
  ).toBeVisible();
  const search = new URLSearchParams({
    originId: trip.origin,
    destinationId: trip.destination,
    departureDate: date,
    passengerCount: "1",
  });
  await page.goto(`/trips?${search}`);
  await page.getByRole("button", { name: "Chọn chuyến", exact: true }).click();
  await page.getByRole("button", { name: "Ghế 1A", exact: true }).click();
  await page
    .getByRole("button", { name: "Tiếp tục đặt vé", exact: true })
    .click();
  await page.getByLabel("Họ và tên (ghế 1A)").fill("Khách Kiểm Thử");
  await page.getByLabel("Email nhận vé").fill("customer@example.com");
  await page.getByLabel("Họ và tên người liên hệ").fill("Khách Kiểm Thử");
  await page.getByLabel("Số điện thoại người liên hệ").fill("0901234567");
  await page
    .getByRole("button", { name: "Xác nhận thông tin", exact: true })
    .click();
  await page.getByRole("button", { name: /Tiếp tục thanh toán/ }).click();
  await expect(page).toHaveURL(/payment\/sepay\/return/);
  expect(bookingBody).toMatchObject({
    holdToken: "actual-hold",
    expectedTotal: 200000,
    currency: "VND",
    paymentChannel: "PREPAID",
  });
  await page.evaluate(() => sessionStorage.removeItem("blue-booking-draft"));
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Thanh toán thành công" }),
  ).toBeVisible();
  expect(sawPayment).toBe(true);
  await page.route("**/api/v1/tickets**", (route) =>
    route.fulfill({
      json:
        new URL(route.request().url()).pathname === "/api/v1/tickets"
          ? {
              page: 0,
              size: 100,
              totalElements: 1,
              totalPages: 1,
              items: [ticket],
            }
          : ticket,
    }),
  );
  await page.route("**/api/v1/refunds?**", (route) =>
    route.fulfill({
      json: { items: [], page: 0, size: 20, totalPages: 0, totalElements: 0 },
    }),
  );
  await page.route(
    `**/api/v1/bookings/${id(6)}/cancellation-preview`,
    async (route) => {
      expect(route.request().postDataJSON()).toEqual({ ticketIds: [id(10)] });
      await route.fulfill({
        json: {
          previewId: id(11),
          ticketIds: [id(10)],
          policyVersion: "policy-v1",
          fee: 20000,
          refundAmount: 180000,
          currency: "VND",
          expiresAt: new Date(Date.now() + 600000).toISOString(),
        },
      });
    },
  );
  await page.route(`**/api/v1/bookings/${id(6)}/cancel`, async (route) => {
    expect(route.request().postDataJSON()).toEqual({
      previewId: id(11),
      expectedVersion: 7,
      reason: "Khách hàng yêu cầu hủy vé",
    });
    await route.fulfill({
      status: 202,
      json: {
        operationId: id(6),
        status: "ACCEPTED",
        acceptedAt: new Date().toISOString(),
      },
    });
  });
  await page.goto("/account/tickets");
  await page
    .getByRole("link", { name: `Xem vé ${ticket.publicCode}`, exact: true })
    .click();
  await page.getByRole("link", { name: "Hủy vé", exact: true }).click();
  await page.getByRole("checkbox").check();
  await page
    .getByRole("button", { name: "Xem phí và tiền hoàn", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Xác nhận hủy 1 vé", exact: true })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Theo dõi hoàn tiền",
  );
  expect(unexpected).toEqual([]);
  expect(errors).toEqual([]);
});
