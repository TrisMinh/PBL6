from pathlib import Path
p=Path('outputs/groups.py')
s=p.read_text(encoding='utf8')
s=s.replace('01 Nhập thông tin đăng ký|Yêu cầu xác minh\n12 Đăng ký tài khoản|Đã tiếp nhận','01 Nhập thông tin đăng ký\n12 Đăng ký tài khoản|Đã tiếp nhận\n10- Yêu cầu xác minh').replace('01 Nhập mã xác minh|Kết quả xác minh\n12 Xác minh mã|Phiên hoặc lỗi','01 Nhập mã xác minh\n12 Xác minh mã|Phiên hoặc lỗi\n10- Kết quả xác minh')
s=s.replace('23 Đọc cấu hình hiện có|Dữ liệu chưa thay đổi','22* Từ chối danh sách sai').replace('13 Đọc lại danh sách hành khách|Trạng thái hiện tại','11* Giữ nguyên trạng thái vé').replace('trước khi lưu cả danh sách','trước khi lưu cả danh sách')
s=s.replace('32! PaymentSucceeded','32! Báo đã thu tiền').replace('Payment phát sự kiện qua RabbitMQ','Payment phát PaymentSucceeded qua RabbitMQ').replace('loop Còn xung đột lịch và nhân viên tiếp tục chỉnh','loop Kiểm tra lần đầu hoặc sau khi đổi phân công').replace('11* Giữ nguyên trạng thái vé','11* Từ chối lên xe').replace('Lập khoản chi và xác nhận nhận tiền','Lập khoản chi và xác nhận đã nhận tiền')
s=s.replace("if k!='reply':count+=1;s=f'{count}. '+s","""if k!='reply':count+=1;s=f'{count}. '+s
  if k=='self':
   y+=48;events.append((a,b,s,[s],25,k,y));y+=36;return""")
s=s.replace("if k=='event' and", """if k=='self':
   u=xs[a]+9
   text(u+26,yy-18,s,25,False,'lm',dx-50)
   line(u,yy,u+93,yy);line(u+93,yy,u+93,yy+31);line(u+93,yy+31,u+7,yy+31)
   poly([(u+22,yy+24),(u+7,yy+31),(u+22,yy+38)],navy,navy)
   box(u-4,yy+30,u+7,yy+47,'#e2e9ff',blue)
   continue
  if k=='event' and""").replace("{'!':'event','-':'reply'}","{'!':'event','-':'reply','*':'self'}")
s=s.replace("text(x,cy","text(x,cy").replace("text(39,y+34","text(39,y+34")
p.write_text(s,encoding='utf8')
