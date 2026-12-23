from pathlib import Path
p=Path('outputs/seq.py')
s=p.read_text(encoding='utf-8-sig')
def replace_line(key,new):
 global s
 a=s.index(key);b=s.index('\n',a)
 s=s[:a]+new+s[b:]
replace_line("draw(3,'Xử lý IPN", """draw(3,'Xử lý IPN và phát hành vé trả trước',['SePay','Payment Service','RabbitMQ','Booking Service'],['alt IPN hợp lệ và giao dịch mới khớp số tiền',call(0,1,'POST IPN kèm khóa bí mật'),ret(1,0,'200 OK sau khi ghi nhận'),ev(1,2,'PaymentSucceeded'),ev(2,3,'Chuyển sự kiện thanh toán'),ev(3,2,'TicketIssued sau khi cấp vé'),'else Khóa xác thực không hợp lệ',call(0,1,'POST IPN'),ret(1,0,'401 Unauthorized'),'end'],'Payment ghi sự kiện vào outbox. Booking chỉ cấp vé sau khi đối chiếu đơn và khoản đã thu.')""")
replace_line("draw(12,", """draw(12,'Hủy chuyến và xử lý đơn bị ảnh hưởng',['Transport Service','RabbitMQ','Booking Service','booking · PostgreSQL'],[ev(0,1,'TripCancelled'),ev(1,2,'Chuyển mã chuyến bị hủy'),call(2,3,'Dừng bán, hủy vé và giải phóng ghế'),ret(3,2,'Đã cập nhật tồn ghế'),'alt Đơn trả trước đã thanh toán',call(2,3,'Ghi số tiền hoàn bằng tổng tiền'),ret(3,2,'REFUND_PENDING'),'else Đơn chờ thanh toán hoặc đã xác nhận trả sau',call(2,3,'Hủy đơn, không tính phí'),ret(3,2,'CANCELLED'),'end'],'Sau khi nhà xe hủy chuyến, trạng thái chờ hoàn không đồng nghĩa khách đã nhận được tiền.')""")
def before(key,line):
 global s
 s=s.replace(key,line+'\n'+key)
before("pair(1,'Đổi mật", """draw(1,'Xác minh số điện thoại trong hồ sơ',[U,'Identity Service','identity · PostgreSQL','Dịch vụ SMS'],[call(0,1,'POST /users/me/phone-verification'),call(1,2,'Lưu yêu cầu xác minh'),ret(2,1,'Mã yêu cầu'),call(1,3,'Gửi mã đến số điện thoại trong hồ sơ'),ret(3,1,'Đã tiếp nhận tin nhắn'),ret(1,0,'202 Accepted'),'opt Khách nhập mã xác minh',call(0,1,'POST /users/me/phone-verification/verify'),call(1,2,'Đối chiếu mã và xác nhận số'),ret(2,1,'Số đã xác minh'),ret(1,0,'204 No Content'),'end'],'Nếu dịch vụ SMS không khả dụng, Identity báo lỗi và không xác nhận số điện thoại.')""")
before("pair(4,'Xem đơn", """draw(3,'Đối chiếu thanh toán khi chưa có kết quả',[U,'API Gateway','Payment Service','SePay'],[call(0,1,'POST /payments/{id}/reconcile'),call(1,2,'Chuyển mã thanh toán'),call(2,3,'Tra cứu giao dịch SePay'),ret(3,2,'Kết quả từ nhà cung cấp'),ret(2,1,'Trạng thái sau đối chiếu'),ret(1,0,'Cập nhật đơn hiển thị')],'Đối chiếu dùng mã giao dịch đã có. Người dùng không cần tạo một khoản thanh toán mới.')""")
before("pair(15,'Đối soát", """pair(15,'Tổng hợp quyết toán và lập khoản chi',A,P,'GET /admin/settlements|Chuyển điều kiện lọc|Đọc các khoản quyết toán|Số tiền theo nhà xe|Dữ liệu đối soát|Kiểm tra kỳ chi trả','POST /admin/payouts|Chuyển kỳ và số tiền|Lưu khoản chi cho nhà xe|PENDING|Đã tạo khoản chi|Hiển thị chờ xử lý','Người có quyền tài chính xác nhận lập khoản chi','Tạo khoản chi chưa xác nhận tiền đã được chuyển. Nhà xe đối chiếu riêng khi nhận tiền.')""")
s=s.replace('Đối soát và xác nhận nhận tiền quyết toán','Đối soát và xác nhận tiền quyết toán').replace('if a==0:box','if a in (0,3):box').replace('i==u==0','i==u and i in (0,3)').replace('w=length(\'[\'+guard','gx=560 if idx==22 else 202\n  w=length(\'[\'+guard').replace('box(196,yy+3,215+w','box(gx-6,yy+3,gx+13+w').replace('text(202,yy+21','text(gx,yy+21').replace('PAY_LATER – chuyến cho phép trả sau','PAY_LATER được phép')
s=s.replace('for a,b,Y,Z in bars:',"""for a,b,ll,n,typ,yy in arrows:
  if typ=='event':box(xs[b]-8,yy,xs[b]+8,yy+19,'#e3eaff',blue)
 for a,b,Y,Z in bars:""").replace('if on(b) else 0','if on(b) or typ=="event" else 0')
s+="\nimport json\n(OUT/'list.json').write_text(json.dumps(figs,ensure_ascii=False),encoding='utf8')\n"
p.write_text(s,encoding='utf8')
