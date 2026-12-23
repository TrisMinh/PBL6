from pathlib import Path
import json
exec(Path('outputs/seq.py').read_text(encoding='utf8').split('figs=[]')[0])
OUT=Path('outputs/groups');OUT.mkdir(exist_ok=True)
data=[]
def seq(title,heads,script,note):
 global g
 no=len(data)+1
 actors=heads.split('|');N=len(actors)
 assert all(t.isascii() for t in actors)
 W=1440;dx=W/N;xs=[dx*(i+.5) for i in range(N)]
 im=Image.new('RGB',(W*S,2600*S),'white');g=ImageDraw.Draw(im)
 y=82;events=[];bars=[];stack=[];fr=[];frames=[];groups=[];count=0
 def message(a,b,s,k):
  nonlocal y,count
  if k!='reply':count+=1;s=f'{count}. '+s
  if k=='self':
   y+=48;events.append((a,b,s,[s],25,k,y));y+=36;return
  width=abs(xs[a]-xs[b])-38
  ll,n=wrap(s,width)
  y+=(44 if no in (1,3) else 49)+(len(ll)-1)*27
  if k=='call':stack.append((a,b,y))
  if k=='reply':
   u,v,Y=stack.pop();assert (a,b)==(v,u),(title,s,stack)
   bars.append((v,Y,y))
   if not stack:bars.append((u,Y-7,y+7))
  events.append((a,b,s,ll,n,k,y))
 for l in script.strip().splitlines():
  l=l.strip()
  if not l:continue
  op,_,s=l.partition(' ')
  if op=='#':
   groups.append([count+1,*s.split('|')]);continue
  if op in ['loop','opt','alt','break']:
   y+=14;fr.append([op,s,y,len(fr),[]]);y+=47
  elif op=='else':
   y+=17;fr[-1][-1].append((y,s));y+=46
  elif op=='end':
   y+=17;frames.append((*fr.pop(),y));y+=6
  else:
   a,b=int(op[0]),int(op[1]);v=s.split('|')
   message(a,b,v[0],{'!':'event','-':'reply','*':'self'}.get(op[2:],'call'))
   if len(v)>1:message(b,a,v[1],'reply')
 assert not stack and not fr,(title,stack,fr)
 for i,row in enumerate(groups):
  stop=groups[i+1][0]-1 if i+1<len(groups) else count
  assert stop>=row[0]
  row[0]=str(row[0]) if stop==row[0] else f'{row[0]}–{stop}'
 bottom=y+28
 for x,name in zip(xs,actors):
  box(x-dx*.445,6,x+dx*.445,72,'#f6f9fd',navy,2,7);text(x,39,name,29,True,limit=dx*.89-18)
  line(x,72,x,bottom,grey,1.6,True)
 guards=[]
 for op,s,Y,depth,splits,Z in frames:
  left=11+depth*26;right=W-left
  box(left,Y,right,Z,None,grey)
  poly([(left,Y),(left+98,Y),(left+98,Y+27),(left+85,Y+40),(left,Y+40)],'#e9f1fb',grey)
  text(left+46,Y+21,op,25,True)
  guards.append((Y,s))
  for yy,label in splits:
   line(left,yy,right,yy,grey,2,True);guards.append((yy,label))
 for a,Y,Z in bars:box(xs[a]-9,Y,xs[a]+9,Z,'#e2e9ff',blue)
 for yy,s in guards:
  label='['+s+']';n=25
  cuts=[0]+sorted(set(xs[a] for a,Y,Z in bars if Y<yy+22<Z))+[W]
  spans=[(max(196,a+20),b-22) for a,b in zip(cuts,cuts[1:])]
  x,X=next(((a,b) for a,b in spans if b-a>=length(label,n,True)),max(spans,key=lambda z:z[1]-z[0]))
  while length(label,n,True)>X-x:n-=1
  assert n>=20,(s,n)
  box(x-3,yy+4,x+length(label,n,True)+4,yy+39,'white','white')
  text(x,yy+22,label,n,True,'lm')
 for a,b,s,ll,n,k,yy in events:
  direction=1 if a<b else -1
  def on(i):return any(v==i and Y<=yy<=Z for v,Y,Z in bars)
  x=xs[a]+(9*direction if on(a) else 0);X=xs[b]-(9*direction if on(b) else 0)
  if k=='self':
   u=xs[a]+9
   text(u+26,yy-18,s,25,False,'lm',dx-50)
   line(u,yy,u+93,yy);line(u+93,yy,u+93,yy+31);line(u+93,yy+31,u+7,yy+31)
   poly([(u+22,yy+24),(u+7,yy+31),(u+22,yy+38)],navy,navy)
   box(u-4,yy+30,u+7,yy+47,'#e2e9ff',blue)
   continue
  if k=='event' and not on(b):
   box(xs[b]-8,yy,xs[b]+8,yy+18,'#e2e9ff',blue);X-=8*direction
  line(x,yy,X,yy,navy,2.4,k=='reply')
  pts=[(X-15*direction,yy-7),(X,yy),(X-15*direction,yy+7)]
  if k=='call':poly(pts,navy,navy)
  else:
   for xx,YY in (pts[0],pts[2]):line(xx,YY,X,yy,navy,2.5)
  for i,t in enumerate(reversed(ll)):
   cx=(x+X)/2;cy=yy-19-i*27
   if abs(a-b)>1:
    tw=length(t,n)/2+4;box(cx-tw,cy-14,cx+tw,cy+14,'white','white')
   text(cx,cy,t,n)
 fill,c=[('#eef3ff','#6685cc'),('#fff8e9','#c68825'),('#ecfaf4','#22996c')][(no-1)%3]
 x=18;X=W-18;y=bottom+5
 poly([(x,y),(X-21,y),(X,y+21),(X,y+65),(x,y+65)],fill,c)
 line(X-21,y,X-21,y+21,c);line(X-21,y+21,X,y+21,c)
 text(39,y+34,'GUC-%02d'%no,25,True,'lm')
 text(161,y+34,note,25,False,'lm',X-193)
 print(no,y+69,count)
 im.crop((0,0,W*S,(y+69)*S)).save(OUT/f's{no+11}.png')
 data.append((no,title,groups))
seq('Quản lý tài khoản và xác thực','User|Client App|Identity Service|Identity DB',"""
# Đăng ký|Tài khoản chỉ được kích hoạt khi mã xác minh hợp lệ và còn hạn.
alt Người dùng mới
01 Nhập thông tin đăng ký
12 Đăng ký tài khoản|Đã tiếp nhận
10- Yêu cầu xác minh
loop Chưa xác minh và còn lượt thử
01 Nhập mã xác minh
12 Xác minh mã|Phiên hoặc lỗi
10- Kết quả xác minh
end
# Khôi phục|Mã khôi phục hợp lệ cho phép đặt mật khẩu mới và thu hồi các phiên cũ.
else Quên mật khẩu
12 Yêu cầu mã khôi phục|Hướng dẫn qua email
12 Gửi mã và mật khẩu mới|Kết quả đặt lại
# Đăng nhập|Identity kiểm tra mật khẩu và trạng thái tài khoản trước khi cấp phiên.
else Đã có tài khoản
01 Gửi thông tin đăng nhập
12 Đăng nhập
23 Đọc tài khoản và quyền|Hồ sơ và vai trò
21- Phiên hoặc lỗi xác thực
10- Kết quả đăng nhập
end
# Quản lý phiên|Sau khi đăng nhập, người dùng có thể sửa hồ sơ. Đăng xuất thu hồi phiên.
opt Có phiên hợp lệ
alt Sửa thông tin
12 Cập nhật hồ sơ|Hồ sơ mới
else Kết thúc phiên
12 Đăng xuất|Đã thu hồi phiên
end
end
""",'Khi làm mới phiên, Identity thay refresh token. Dùng lại token đã thu hồi sẽ vô hiệu hóa nhóm phiên.')
seq('Tìm kiếm chuyến xe','Passenger|Client App|Transport Service|Booking Service',"""
# Tìm chuyến|Transport tìm theo điểm đi, điểm đến và ngày đi. Khách có thể đổi tiêu chí.
loop Khách tiếp tục tìm hoặc thay đổi tiêu chí
01 Nhập hành trình và ngày đi
12 Tìm chuyến mở bán|Danh sách chuyến
10- Kết quả tìm kiếm
end
# Xem kết quả|Nếu có chuyến, ứng dụng lấy thông tin hành trình và điểm đón trả.
alt Có chuyến phù hợp
01 Chọn chuyến
12 Xem chi tiết chuyến|Giờ đi và giá vé
12 Lấy điểm dừng|Các điểm đón trả
# Kiểm tra chỗ|Tồn ghế do Booking quản lý. Khách chưa giữ ghế ở bước này.
13 Tra cứu tình trạng ghế của chuyến|Sơ đồ và trạng thái ghế
10- Hiển thị chuyến đã chọn
else Không có kết quả
01 Đổi ngày hoặc tuyến|Mở bộ lọc tìm kiếm
end
""",'Khách vãng lai có thể tìm chuyến. Đặt vé yêu cầu tài khoản đã xác thực.')
seq('Đặt vé và thanh toán','Customer|Client App|Booking Service|Payment Service|SePay',"""
# Giữ ghế|Booking giữ toàn bộ nhóm ghế hoặc từ chối nếu có xung đột. Khách có thể chọn lại.
loop Lặp đến khi giữ được toàn bộ ghế
01 Chọn ghế
12 Yêu cầu giữ ghế|Mã giữ hoặc xung đột
10- Kết quả giữ chỗ
end
# Chốt đơn|Booking kiểm tra hạn giữ, hành khách và giá cuối. Mã giảm giá là tùy chọn.
opt Có mã giảm giá
12 Tính giá sau giảm|Giá tạm tính
end
12 Tạo đơn đặt vé|Mã đơn và trạng thái
# Thanh toán|Trả trước cần IPN hợp lệ. Payment phát PaymentSucceeded qua RabbitMQ sau khi ghi nhận tiền.
alt Trả trước
13 Khởi tạo thanh toán|Thông tin SePay
14 Mở trang thanh toán|Điều hướng về ứng dụng
43 Gửi IPN|Phản hồi IPN
opt Đã xác thực và khớp số tiền
32! Báo đã thu tiền
end
# Phát hành vé|Đơn trả sau đủ điều kiện được xác nhận ngay. Trả trước chỉ cấp vé khi đã thu tiền.
else Trả sau được phép
12 Xem đơn đã xác nhận|CONFIRMED
end
12 Lấy vé của đơn|Vé đã cấp hoặc chờ
""",'Khách quay lại ứng dụng và SePay gửi IPN là hai việc độc lập. Thứ tự có thể thay đổi.')
seq('Quản lý đơn đặt chỗ và vé','Passenger|Client App|Booking Service|Booking DB',"""
# Phạm vi tra cứu|Khách đã đăng nhập chỉ xem đơn của mình. Khách vãng lai phải cung cấp thông tin xác minh.
alt Có phiên đăng nhập
01 Mở lịch sử đơn
12 Lấy danh sách đơn
23 Lọc theo chủ đơn|Danh sách phù hợp
21- Các đơn của khách
10- Hiển thị lịch sử
else Tra cứu không đăng nhập
01 Nhập mã và thông tin xác minh
12 Xác minh quyền tra cứu
23 Đối chiếu thông tin|Kết quả đối chiếu
21- Token tạm thời hoặc lỗi
10- Kết quả tra cứu
end
# Xem vé|Token chỉ có hiệu lực trong phạm vi đơn đã xác minh. Đơn chờ thanh toán có thể chưa có vé.
opt Có quyền xem đơn
12 Mở chi tiết vé|Trạng thái và vé đã cấp
# Nhiều hành khách|Khách mở từng vé điện tử trong đơn để xem thông tin và mã QR tương ứng.
loop Với mỗi vé khách chọn
01 Chọn vé điện tử|Thông tin vé và mã QR
end
end
""",'Khi thông tin xác minh sai, hệ thống không trả dữ liệu hành khách hoặc mã QR.')

seq('Hủy vé và hoàn tiền','Customer|Client App|Booking Service|Payment Service|Finance Staff',"""
# Xem phí|Booking tính phí trên số tiền thực trả. Xem trước chưa làm thay đổi vé.
01 Chọn vé cần hủy
12 Xem trước phí hủy|Phí và tiền hoàn
10- Hiển thị bảng tính
# Xác nhận|Khi khách đồng ý, máy chủ kiểm tra lại báo giá trước khi hủy và giải phóng ghế.
alt Đồng ý và báo giá còn hiệu lực
01 Xác nhận hủy
12 Hủy vé đã chọn|Trạng thái đơn mới
10- Xác nhận hủy vé
# Hoàn tiền|Nhân viên kiểm tra người nhận, chuyển khoản rồi ghi mã tham chiếu. Payment thông báo kết quả cho Booking.
opt Có khoản trả trước cần hoàn
23! RefundRequested
43 Xem khoản hoàn|Thông tin đối chiếu
43 Ghi mã chuyển tiền|Đã ghi nhận
32! RefundSucceeded
end
# Báo giá hết hạn|Khách phải xem lại phí trước khi xác nhận. Nếu dừng thao tác, vé vẫn giữ nguyên.
else Báo giá đã hết hạn
12 Tính lại phí hủy|Báo giá mới
end
""",'Đơn trả sau chưa thu tiền không phát sinh yêu cầu hoàn. Mỗi khoản hoàn cần được đối chiếu riêng.')
seq('Quản lý thông báo','User|Client App|Notification Service|Notification DB',"""
# Tải danh sách|Thông báo được lọc theo tài khoản hiện tại. Mỗi lần tải chỉ lấy một trang.
loop Người dùng mở hộp thư hoặc yêu cầu trang tiếp theo
01 Xem thông báo
12 Yêu cầu một trang
23 Đọc theo người nhận|Thông báo trong trang
21- Dữ liệu phân trang
10- Hiển thị danh sách
end
# Đánh dấu đã đọc|Máy chủ kiểm tra người nhận trước khi ghi thời điểm đọc và cập nhật số chưa đọc.
alt Có thông báo được chọn
01 Mở thông báo
12 Đánh dấu đã đọc
23 Cập nhật theo mã và chủ sở hữu|Kết quả cập nhật
21- Trạng thái đọc
10- Hiển thị nội dung
# Danh sách trống|Giao diện thông báo chưa có dữ liệu và không gửi yêu cầu đánh dấu đã đọc.
else Không có thông báo
01 Xem hộp thư|Hiển thị trạng thái trống
end
""",'Lỗi chuyển phát thông báo không làm thay đổi kết quả đặt vé hoặc thanh toán.')
seq('Quản lý thông tin nhà xe','Operator Staff|Operator Portal|Transport Service|Identity Service',"""
# Hồ sơ tổ chức|Transport xác định nhà xe theo danh tính của nhân viên và trả về hồ sơ hiện tại.
01 Mở hồ sơ nhà xe
12 Lấy thông tin tổ chức|Hồ sơ hiện tại
10- Hiển thị hồ sơ
# Sửa thông tin|Chỉ nhân viên có quyền được cập nhật thông tin nhà xe. Khi bị từ chối, dữ liệu cũ được giữ lại.
alt Cập nhật hồ sơ
01 Nhập thay đổi
12 Lưu thông tin nhà xe|Hồ sơ mới hoặc lỗi
10- Kết quả lưu
# Thành viên|Identity quản lý tài khoản nhân viên và phạm vi tổ chức. Có thể xử lý lần lượt nhiều thành viên.
else Quản lý nhân viên
13 Xem nhân viên thuộc tổ chức|Danh sách nhân viên
loop Mỗi nhân viên được chọn
13 Tạo hoặc sửa hồ sơ nhân viên|Kết quả theo tài khoản
end
end
""",'Một nhân viên chỉ được thao tác trong phạm vi nhà xe và quyền được cấp.')
seq('Quản lý phương tiện và tài xế','Operator Staff|Operator Portal|Transport Service|Transport DB',"""
# Phương tiện|Khi thêm hoặc sửa xe, Transport kiểm tra thông tin phương tiện và biển số trong phạm vi nhà xe.
alt Cấu hình phương tiện
01 Nhập hồ sơ xe
12 Lưu phương tiện
23 Kiểm tra và ghi xe|Mã xe
21- Xe đã lưu
10- Hiển thị hồ sơ xe
# Sơ đồ ghế|Mã ghế và vị trí trong cùng xe phải duy nhất. Thay đổi mẫu không sửa bản chụp của chuyến đã công bố.
opt Nhà xe thay sơ đồ ghế
12 Gửi cấu hình ghế
23 Lưu sơ đồ hợp lệ|Kết quả lưu
21- Sơ đồ mới hoặc lỗi
end
# Tài xế|Hồ sơ tài xế mô tả điều kiện phân công. Tài khoản đăng nhập được quản lý tại Identity.
else Quản lý tài xế
12 Lưu hồ sơ tài xế
23 Kiểm tra và ghi hồ sơ|Mã tài xế
21- Hồ sơ đã cập nhật
end
# Ngừng sử dụng|Nếu xe hoặc tài xế còn ràng buộc, hệ thống có thể từ chối chuyển trạng thái.
opt Yêu cầu ngừng sử dụng
12 Đổi trạng thái tài nguyên|Kết quả kiểm tra ràng buộc
end
""",'Ngừng sử dụng xe hoặc tài xế vẫn giữ lại thông tin phục vụ tra cứu lịch sử.')
seq('Quản lý tuyến đường và điểm dừng','Operator Staff|Operator Portal|Transport Service|Transport DB',"""
# Tạo tuyến|Nhà xe khai báo mã tuyến, điểm đầu và điểm cuối. Mã tuyến phải duy nhất trong tổ chức.
01 Nhập thông tin tuyến
12 Tạo hoặc sửa tuyến
23 Kiểm tra và lưu tuyến|Mã tuyến
21- Hồ sơ tuyến
10- Mở cấu hình hành trình
# Xếp thứ tự|Nhân viên có thể sắp xếp lại từng điểm và chọn quyền đón, trả trước khi lưu cả danh sách.
loop Với mỗi điểm dừng
01 Chọn vị trí và quyền đón trả|Cập nhật bản nháp
end
# Lưu hành trình|Nếu số thứ tự hoặc điểm dừng bị lặp, nhà xe phải sửa lại danh sách.
12 Gửi danh sách điểm dừng
alt Cấu hình hợp lệ
23 Thay danh sách điểm dừng|Đã lưu
else Cấu hình sai
22* Từ chối danh sách sai
end
21- Kết quả lưu hoặc lỗi
""",'Danh sách điểm dừng được gửi theo tuyến. Khách chỉ chọn được các điểm có quyền đón hoặc trả phù hợp.')
seq('Lập lịch và mở bán chuyến xe','Operator Portal|Transport Service|RabbitMQ|Booking Service',"""
# Kiểm tra lịch|Nhà xe chọn tuyến, xe và tài xế. Nếu trùng lịch, nhân viên đổi tài nguyên hoặc thời gian.
loop Kiểm tra lần đầu hoặc sau khi đổi phân công
01 Kiểm tra giờ chạy và phân công|Tình trạng khả dụng
end
# Tạo chuyến|Nhà xe có thể lập một chuyến đơn hoặc nhiều chuyến theo quy tắc lặp.
alt Chuyến đơn
01 Tạo chuyến nháp|Mã chuyến
else Lịch lặp
01 Gửi quy tắc lặp|Kết quả lập lịch
end
# Công bố|Transport phát thông tin chuyến. Booking khởi tạo bản chụp chuyến và tồn ghế theo thông điệp nhận được.
loop Mỗi chuyến đủ điều kiện công bố
01 Công bố chuyến|Đã ghi nhận
12! TripPublished
23! Chuyển dữ liệu chuyến
# Mở bán|Transport chỉ cho mở bán khi nhận xác nhận tồn ghế sẵn sàng cho chuyến tương ứng.
opt Khởi tạo tồn ghế thành công
32! TripInventoryReady
21! Xác nhận tồn ghế
end
end
""",'Phản hồi công bố chuyến không thay thế sự kiện xác nhận tồn ghế từ Booking.')
seq('Vận hành chuyến xe và kiểm vé','Driver|Driver App|Transport Service|Booking Service',"""
# Phân công|Ứng dụng hiển thị chuyến được phân công. Tài xế chọn chuyến để xem danh sách hành khách.
loop Mỗi 30 giây khi mở danh sách chuyến
12 Tải chuyến của tài xế|Danh sách được giao
end
01 Mở chuyến
13 Tra cứu danh sách hành khách|Tình trạng vé và ghế
10- Danh sách hành khách
# Kiểm vé|Tài xế quét QR hoặc nhập mã. Booking kiểm tra chuyến, quyền và trạng thái vé.
loop Mỗi lượt khách lên xe
01 Quét hoặc nhập mã
13 Kiểm tra hiệu lực vé|Kết quả xác thực
# Xác nhận lên xe|Chỉ ghi nhận vé hợp lệ. Vé đã hủy, sai chuyến hoặc đã sử dụng không được ghi nhận lần nữa.
alt Vé hợp lệ và tài xế xác nhận
13 Ghi nhận check-in|Trạng thái mới
else Vé không hợp lệ
11* Từ chối check-in
end
10- Hiển thị kết quả kiểm vé
end
# Vận hành|Transport kiểm tra quyền và bước chuyển trước khi cập nhật trạng thái chuyến.
opt Khởi hành hoặc kết thúc chuyến
12 Chuyển trạng thái|Kết quả vận hành
end
""",'Kiểm tra mã không làm thay đổi trạng thái vé. Check-in là một thao tác xác nhận riêng.')
seq('Hủy chuyến xe và xử lý đơn liên quan','Operator Portal|Transport Service|RabbitMQ|Booking Service|Booking DB',"""
# Xác nhận hủy|Transport kiểm tra tổ chức, quyền, phiên bản và trạng thái chuyến trước khi dừng bán.
01 Gửi mã chuyến và lý do|Kết quả hủy chuyến
alt Hủy thành công
12! TripCancelled
23! Chuyển mã chuyến
# Xử lý ghế và vé|Booking cập nhật bản chụp chuyến, kết thúc lượt giữ, hủy vé và giải phóng ghế.
34 Dừng bán và hủy vé|Đã cập nhật ghế
# Xử lý đơn|Đơn trả trước đã thu được ghi nhận chờ hoàn toàn bộ. Các đơn đủ điều kiện còn lại được hủy không phí.
loop Mỗi đơn chịu ảnh hưởng
alt PREPAID và PAID
34 Ghi tiền hoàn|REFUND_PENDING
else Chưa thu tiền
34 Hủy đơn|CANCELLED
end
end
# Xung đột|Nếu từ chối hủy, hệ thống không phát sự kiện hủy chuyến. Nhân viên có thể kiểm tra lại lịch.
else Từ chối hoặc xung đột phiên bản
01 Tải lại lịch chuyến|Trạng thái hiện tại
end
""",'Vòng lặp mô tả quy tắc áp dụng cho từng đơn. Booking có thể cập nhật nhiều đơn trong một giao dịch.')

seq('Quản lý người dùng và tổ chức','Administrator|Admin Portal|Identity Service|Transport Service',"""
# Người dùng|Quản trị viên tìm tài khoản, điều chỉnh hồ sơ hoặc trạng thái theo quyền nền tảng.
alt Quản lý tài khoản
01 Tìm người dùng
12 Tra cứu tài khoản|Hồ sơ và trạng thái
10- Thông tin người dùng
12 Lưu thay đổi tài khoản|Kết quả cập nhật
# Phân quyền|Khi thay bộ vai trò, Identity thu hồi phiên cũ để quyền mới có hiệu lực trong lần đăng nhập tiếp theo.
opt Cần thay đổi quyền
12 Thay bộ vai trò|Đã thu hồi phiên cũ
end
# Tổ chức|Transport quản lý hồ sơ nhà xe. Mã tổ chức được dùng để gắn thành viên trong Identity.
else Quản lý nhà xe
01 Nhập thông tin tổ chức
13 Tạo hoặc cập nhật hồ sơ nhà xe|Mã tổ chức
10- Hiển thị nhà xe
# Thành viên|Mỗi yêu cầu thêm hoặc sửa thành viên cần đúng phạm vi và vai trò được phép cấp.
loop Mỗi tài khoản được phân công
12 Lưu quan hệ thành viên|Kết quả theo tài khoản
end
end
""",'Quyền nền tảng và quyền thành viên nhà xe có phạm vi khác nhau.')
seq('Quản lý và áp dụng mã giảm giá','Administrator|Admin API Client|Booking Service|Customer App',"""
# Thiết lập|Quản trị viên nhập mã, tỷ lệ giảm, mức trần, thời hạn và phạm vi áp dụng qua API.
01 Nhập điều kiện ưu đãi
12 Tạo hoặc cập nhật mã|Kết quả kiểm tra và lưu
10- Kết quả cấu hình
# Tra cứu|Ứng dụng tra cứu danh sách ưu đãi theo chuyến. Khách có thể thử mã khác nếu mã hiện tại bị từ chối.
32 Lấy ưu đãi của chuyến|Các mã phù hợp
loop Khách muốn thử mã và chưa chốt đơn
32 Yêu cầu tính mức giảm|Báo giá hoặc lý do từ chối
end
# Áp dụng|Booking kiểm tra lại mã tại thời điểm tạo đơn. Khách phải xác nhận nếu cần thay đổi lựa chọn.
alt Chọn một mã hợp lệ
32 Tạo đơn kèm mã|Giá sau giảm
else Khách bỏ mã
32 Tạo đơn không có mã|Giá chưa giảm
end
""",'Mỗi đơn dùng tối đa một mã. Sơ đồ thể hiện API quản trị, không giả định đã có màn hình riêng.')
seq('Quản lý giao dịch và đối soát','Finance Staff|Finance Portal|Booking Service|Payment Service|Operator Portal',"""
# Tra soát|Nhân viên dùng mã nghiệp vụ để đối chiếu đơn với thanh toán và lịch sử liên quan.
01 Nhập điều kiện lọc
12 Tìm đơn và mã tham chiếu|Kết quả tra cứu
13 Tra cứu thanh toán và lịch sử|Dấu vết giao dịch
10- Kết quả đối chiếu
# Khoản hoàn|Với khoản hoàn đã chuyển, nhân viên lưu mã tham chiếu để phục vụ kiểm toán.
alt Xử lý hoàn tiền
13 Đọc khoản hoàn|Số tiền và người nhận
opt Đã chuyển tiền
13 Lưu mã tham chiếu chuyển tiền|Kết quả ghi nhận
end
# Quyết toán|Người có quyền tài chính kiểm tra kỳ và số tiền của nhà xe trước khi tạo khoản chi.
else Quyết toán nhà xe
13 Tổng hợp các khoản quyết toán|Số tiền phải trả
13 Lập khoản chi theo kỳ|PENDING
# Biên nhận|Sau khi đối chiếu với khoản thực nhận, nhà xe xác nhận một lần cho từng khoản quyết toán.
opt Nhà xe đã nhận tiền
43 Xem quyết toán|Khoản cần kiểm tra
43 Xác nhận đã nhận|Biên nhận
end
end
""",'Lập khoản chi và xác nhận đã nhận tiền là hai thao tác độc lập, do hai phía thực hiện.')
seq('Báo cáo và thống kê','Report Viewer|Reporting Portal|Reporting Service|Reporting DB',"""
# Chọn phạm vi|Người xem chọn kỳ, múi giờ và phạm vi nhà xe theo quyền. Có thể đổi bộ lọc để so sánh nhiều kỳ.
loop Người xem yêu cầu báo cáo hoặc thay đổi kỳ
01 Chọn loại và kỳ báo cáo
12 Gửi yêu cầu có xác thực
# Chọn dữ liệu|Reporting đọc bảng tổng hợp tương ứng với loại báo cáo. Mỗi yêu cầu chỉ đi qua một nhánh.
alt Doanh thu
23 Đọc doanh thu và tiền hoàn|Số liệu tài chính
else Đơn đặt chỗ
23 Đọc đơn theo thời gian|Số liệu đơn đặt
else Tỷ lệ lấp đầy
23 Đọc sức chứa và tồn ghế|Số ghế theo chuyến
end
# Hiển thị|Ứng dụng trình bày số liệu được phép xem. Nếu bộ lọc ngoài phạm vi, máy chủ từ chối yêu cầu trước khi đọc.
21- Kết quả tổng hợp
11* Dựng báo cáo
10- Hiển thị theo bộ lọc
end
""",'Dữ liệu cập nhật theo sự kiện. Báo cáo có thể chậm hơn thời điểm phát sinh giao dịch.')
(OUT/'list.json').write_text(json.dumps(data,ensure_ascii=False),encoding='utf8')

