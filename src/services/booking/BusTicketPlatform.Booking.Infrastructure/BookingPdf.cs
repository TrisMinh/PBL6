using PdfSharp.Drawing;
using PdfSharp.Fonts;
using PdfSharp.Pdf;
using QRCoder;

namespace BusTicketPlatform.Booking.Infrastructure;

internal static class BookingPdf
{
    private sealed class BlueFont : IFontResolver
    {
        public FontResolverInfo ResolveTypeface(string familyName, bool bold, bool italic) => new("BLUE");
        public byte[] GetFont(string faceName)
        {
            using var stream = typeof(BookingPdf).Assembly.GetManifestResourceStream("BLUE.ttf")!;
            using var buffer = new MemoryStream();
            stream.CopyTo(buffer);
            return buffer.ToArray();
        }
    }

    static BookingPdf() => GlobalFontSettings.FontResolver = new BlueFont();

    public static byte[] Create(string title, IReadOnlyList<(string Label, string Value)> rows, string? payload = null)
    {
        using var document = new PdfDocument();
        var page = document.AddPage();
        page.Size = PdfSharp.PageSize.A4;
        using (var g = XGraphics.FromPdfPage(page))
        {
            var navy = new XSolidBrush(XColor.FromArgb(17, 45, 76));
            var blue = new XSolidBrush(XColor.FromArgb(18, 91, 205));
            var pale = new XSolidBrush(XColor.FromArgb(240, 246, 255));
            var font = new XFont("BLUE", 13);
            g.DrawString("BLUE", new XFont("BLUE", 25), blue, 40, 55);
            g.DrawString(title, new XFont("BLUE", 22), navy, 40, 100);
            double y = 125;
            foreach (var (label, value) in rows)
            {
                var lines = new List<string>();
                var line = "";
                foreach (var c in value.ReplaceLineEndings(" "))
                {
                    if (g.MeasureString(line + c, font).Width > 330)
                    {
                        lines.Add(line);
                        line = "";
                    }
                    line += c;
                }
                lines.Add(line);
                var h = 21 + 18 * lines.Count;
                g.DrawRectangle(pale, 40, y, 515, h - 2);
                g.DrawString(label, font, navy, 52, y + 24);
                foreach (var part in lines)
                {
                    g.DrawString(part, font, navy, 540 - g.MeasureString(part, font).Width, y + 24);
                    y += 18;
                }
                y += 21;
            }
            if (payload != null)
            {
                using var matrix = QRCodeGenerator.GenerateQrCode(payload, QRCodeGenerator.ECCLevel.M);
                var size = Math.Min(228, 775 - y);
                var unit = size / matrix.ModuleMatrix.Count;
                for (var r = 0; r < matrix.ModuleMatrix.Count; r++)
                    for (var c = 0; c < matrix.ModuleMatrix.Count; c++)
                        if (matrix.ModuleMatrix[r][c])
                            g.DrawRectangle(XBrushes.Black, (595 - size) / 2 + c * unit, y + r * unit, unit + .05, unit + .05);
            }
            g.DrawString(payload == null ? "Biên lai xác nhận thanh toán, không thay thế hóa đơn VAT."
                : "Khi lên xe, hãy đưa mã QR hoặc đọc mã vé cho tài xế.", font, navy, 40, 803);
        }
        using var output = new MemoryStream();
        document.Save(output, false);
        return output.ToArray();
    }
}
