# Identity Database ERD

`identity_db` · [Cấu trúc ban đầu](../../database/identity/001_initial.sql) · [Xác minh điện thoại](../../database/identity/003_phone_verification.sql) · [Khởi tạo tùy chọn tài khoản](../../../src/services/identity/BusTicketPlatform.Identity.Infrastructure/SqlBaselineMigrator.cs)

Mỗi tài khoản có thể có nhiều phiên đăng nhập, vai trò và yêu cầu xác minh điện thoại. Bảng `customer_preferences` lưu tùy chọn riêng của từng tài khoản.

```mermaid
erDiagram
    USERS {
        uuid id PK
        varchar full_name
        varchar email
        varchar normalized_email
        varchar phone
        varchar normalized_phone
        varchar password_hash
        varchar status
        timestamptz email_verified_at
        integer failed_login_count
        timestamptz lockout_until
        bigint authorization_version
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        bigint row_version
        varchar verified_phone
    }

    ROLES {
        uuid id PK
        varchar code UK
        varchar scope
        varchar description
        boolean system_role
        timestamptz created_at
    }

    PERMISSIONS {
        uuid id PK
        varchar code UK
        varchar scope
        varchar resource
        varchar action
        timestamptz created_at
    }

    ROLE_PERMISSIONS {
        uuid role_id PK,FK
        uuid permission_id PK,FK
    }

    ORGANIZATION_MEMBERSHIPS {
        uuid id PK
        uuid user_id FK
        uuid organization_id_external
        varchar status
        timestamptz started_at
        timestamptz ended_at
        timestamptz created_at
        timestamptz updated_at
        bigint row_version
    }

    USER_ROLES {
        uuid id PK
        uuid user_id FK
        uuid role_id FK
        uuid organization_id_external
        boolean active
        timestamptz created_at
        timestamptz ended_at
    }

    REFRESH_SESSIONS {
        uuid id PK
        uuid user_id FK
        uuid family_id
        varchar token_hash UK
        timestamptz issued_at
        timestamptz expires_at
        timestamptz revoked_at
        uuid replaced_by_session_id FK
        varchar revoke_reason
        varchar user_agent_hash
        varchar ip_hash
    }

    AUTH_CHALLENGES {
        uuid id PK
        uuid user_id FK
        varchar target_normalized
        varchar challenge_type
        varchar token_hash UK
        varchar status
        integer failed_attempts
        timestamptz created_at
        timestamptz expires_at
        timestamptz consumed_at
        bigint row_version
    }

    SECURITY_AUDITS {
        uuid id PK
        uuid actor_id
        uuid target_user_id
        varchar action
        varchar result
        varchar reason_code
        uuid correlation_id
        jsonb safe_metadata
        timestamptz occurred_at
    }

    PHONE_VERIFICATION_REQUESTS {
        uuid id PK
        uuid user_id FK
        varchar phone
        varchar profile_phone
        text code_hash
        integer attempts
        timestamptz created_at
        timestamptz expires_at
        timestamptz used_at
    }

    CUSTOMER_PREFERENCES {
        uuid user_id PK,FK
        jsonb preferences
        timestamptz updated_at
    }

    ROLES ||--o{ ROLE_PERMISSIONS : "role_id"
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : "permission_id"
    USERS ||..o{ ORGANIZATION_MEMBERSHIPS : "user_id"
    USERS ||..o{ USER_ROLES : "user_id"
    ROLES ||..o{ USER_ROLES : "role_id"
    USERS ||..o{ REFRESH_SESSIONS : "user_id"
    REFRESH_SESSIONS |o..o{ REFRESH_SESSIONS : "replaced_by_session_id"
    USERS |o..o{ AUTH_CHALLENGES : "user_id"
    USERS ||..o{ PHONE_VERIFICATION_REQUESTS : "user_id"
    USERS ||--o| CUSTOMER_PREFERENCES : "user_id"
```

## Ràng buộc dữ liệu

- Email và số điện thoại đã chuẩn hóa chỉ được dùng cho một tài khoản chưa bị xóa.
- Mỗi tài khoản có tối đa một dòng trong `customer_preferences`. Khóa chính `user_id` cũng là khóa ngoại đến `users`.
- Một tài khoản chỉ có một tư cách thành viên ở trạng thái `ACTIVE` hoặc `SUSPENDED` trong cùng nhà xe. Khi phân quyền, hệ thống kiểm tra trùng vai trò đang hoạt động theo từng nhà xe hoặc trên toàn hệ thống.
- Mỗi quyền có một mã riêng và một bộ `(scope, resource, action)` duy nhất. Bảng `role_permissions` dùng khóa chính ghép `(role_id, permission_id)`.
- `auth_challenges.user_id` có thể để trống. Hai cột `actor_id` và `target_user_id` của `security_audits` không có khóa ngoại.
