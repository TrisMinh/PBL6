# 2.2.1. Định danh và hồ sơ

[Tổng quan](README.md) · [Tác nhân](actors.md) · [Danh mục UC](use-cases-by-actor.md) · [Tuần tự](../02-03-sequence-diagrams/01-identity-and-profile.md)

Người có tài khoản có thể là khách hàng, tài xế, nhân viên nhà xe hoặc nhân sự nền tảng. Đăng ký công khai dành cho khách hàng. Tài khoản nhân viên được cấp theo tổ chức và quyền. Đổi mật khẩu khi biết mật khẩu cũ khác với khôi phục bằng mã email. Xem [API xác thực](../../../src/services/identity/BusTicketPlatform.Identity.Api/IdentityEndpoints.cs) và [xác minh điện thoại](../../../src/services/identity/BusTicketPlatform.Identity.Api/PhoneVerificationEndpoints.cs).

```mermaid
flowchart LR
    G["◯<br/>╱│╲<br/>╱ ╲<br/>Khách vãng lai"]
    U["◯<br/>╱│╲<br/>╱ ╲<br/>Người có tài khoản"]
    C["◯<br/>╱│╲<br/>╱ ╲<br/>Khách hàng"]
    N["«hệ thống ngoài»<br/>Dịch vụ gửi thông báo"]
    subgraph SYS["Hệ thống đặt vé xe khách BLUE"]
        direction TB
        X1(["UC-AUTH-01<br/>Đăng ký và kích hoạt tài khoản"])
        X2(["UC-AUTH-02<br/>Đăng nhập"])
        X3(["UC-AUTH-03<br/>Làm mới phiên và đăng xuất"])
        X4(["UC-AUTH-04<br/>Khôi phục mật khẩu"])
        X5(["UC-PROFILE-01<br/>Quản lý hồ sơ cá nhân"])
        EMAIL(["Xác minh qua email"])
        SMS(["Xác minh số điện thoại"])
        X1 -. "«include»" .-> EMAIL
        X4 -. "«include»" .-> EMAIL
        SMS -. "«extend» khi xác minh số" .-> X5
    end
    G --- X1
    U --- X2
    U --- X3
    U --- X4
    C --- X5
    EMAIL --- N
    SMS --- N
    C --- SMS
    classDef actor fill:transparent,stroke:transparent
    class G,U,C actor
    style SYS fill:transparent
```

## Đặc tả nghiệp vụ

### UC-AUTH-01

**Đăng ký và kích hoạt tài khoản** · MUST · Khách vãng lai

- **Điều kiện.** Nhập thông tin đăng ký hợp lệ.
- **Luồng chính.** Tạo tài khoản chờ xác minh, gửi mã email và kiểm tra mã người dùng nhập.
- **Hậu điều kiện.** Tài khoản được kích hoạt sau khi xác minh thành công.
- **Ngoại lệ và giới hạn.** Mã hết hạn hoặc sai không kích hoạt tài khoản.

### UC-AUTH-02

**Đăng nhập** · MUST · Người có tài khoản

- **Điều kiện.** Có tài khoản hoạt động.
- **Luồng chính.** Kiểm tra thông tin đăng nhập và cấp phiên theo quyền.
- **Hậu điều kiện.** Người dùng có phiên gắn với danh tính và phạm vi quyền được cấp.
- **Ngoại lệ và giới hạn.** Sai mật khẩu hoặc tài khoản bị khóa thì không cấp phiên.

### UC-AUTH-03

**Làm mới phiên và đăng xuất** · MUST · Người có tài khoản

- **Điều kiện.** Có phiên hoặc mã làm mới.
- **Luồng chính.** Ứng dụng gia hạn phiên khi cần. Khi đăng xuất, hệ thống thu hồi phiên và ứng dụng xóa dữ liệu đăng nhập.
- **Hậu điều kiện.** Phiên được gia hạn hoặc thu hồi theo yêu cầu. Phiên đã thu hồi không thể dùng để làm mới.
- **Ngoại lệ và giới hạn.** Phiên không còn hợp lệ yêu cầu đăng nhập lại.

### UC-AUTH-04

**Khôi phục mật khẩu** · MUST · Người có tài khoản

- **Điều kiện.** Có thể nhận mã qua email đã đăng ký.
- **Luồng chính.** Người dùng chọn “Quên mật khẩu?” và nhập email đã đăng ký. Hệ thống gửi mã xác minh đến email này. Người dùng nhập mã và mật khẩu mới để xác nhận.
- **Hậu điều kiện.** Mật khẩu mới có hiệu lực sau khi mã xác minh được chấp nhận.
- **Ngoại lệ và giới hạn.** Nếu mã sai, hết hạn hoặc đã dùng, hệ thống giữ nguyên mật khẩu. Nếu mật khẩu mới không hợp lệ, người dùng cần nhập lại.

### UC-PROFILE-01

**Quản lý hồ sơ cá nhân** · MUST · Khách hàng

- **Điều kiện.** Đã đăng nhập.
- **Luồng chính.** Xem, sửa thông tin và lưu hồ sơ của mình. Khi xác minh điện thoại, nhập mã nhận qua SMS.
- **Hậu điều kiện.** Hồ sơ được lưu. Trạng thái xác minh chỉ thay đổi sau khi đối chiếu mã thành công.
- **Ngoại lệ và giới hạn.** Không đánh dấu số điện thoại đã xác minh nếu gửi mã lỗi hoặc mã sai.
