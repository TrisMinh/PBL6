from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
from functools import lru_cache
import re,math
OUT=Path('outputs/sequence');OUT.mkdir(exist_ok=True)
S=2;W=1440;xs=[165,535,905,1275];navy='#102e4e';blue='#4366d5';grey='#61809f'
@lru_cache(None)
def font(n,b=False):return ImageFont.truetype('C:/Windows/Fonts/'+('arialbd' if b else 'arial')+'.ttf',n*S)
def length(t,n,b=False):return font(n,b).getlength(t)/S
def line(x,y,X,Y,c=navy,w=2,dash=False):
 if dash:
  L=math.hypot(X-x,Y-y)
  for j in range(0,int(L),17):
   a=j/L;b=min(1,(j+10)/L)
   line(x+(X-x)*a,y+(Y-y)*a,x+(X-x)*b,y+(Y-y)*b,c,w)
 else:g.line((x*S,y*S,X*S,Y*S),fill=c,width=round(w*S))
def box(x,y,X,Y,fill,c,w=2,r=0):
 g.rounded_rectangle((x*S,y*S,X*S,Y*S),radius=r*S,fill=fill,outline=c,width=w*S)
def poly(points,fill,c):
 g.polygon([(x*S,y*S) for x,y in points],fill=fill,outline=c,width=2*S)
def text(x,y,t,n=26,b=False,anchor='mm',limit=1400):
 while length(t,n,b)>limit:n-=1
 assert n>=21,(t,n)
 g.text((x*S,y*S),t,font=font(n,b),fill=navy,anchor=anchor)
def wrap(t,w):
 for n in range(26,21,-1):
  if length(t,n)<=w:return [t],n
  opts=[(max(length(t[:i],n),length(t[i:].strip(),n)),i) for i,c in enumerate(t) if c==' ' or (c=='/' and i>6)]
  if opts and min(opts)[0]<=w:
   i=min(opts)[1];return [t[:i],t[i:].strip()],n
 raise ValueError(t)
figs=[]
def draw(no,title,actors,ops,note):
 global g
 idx=len(figs)+12;figs.append((no,title))
 im=Image.new('RGB',(W*S,1600*S),'white');g=ImageDraw.Draw(im)
 y=79;arrows=[];frames=[];active=[];bars=[];opener=None
 for item in ops:
  if isinstance(item,str):
   if item=='end':
    frames.append((opener,y+13));opener=None;y+=23
   elif item.startswith('else '):
    frames.append(((y+9,'else',item[5:]),None));y+=51
   else:
    tag,cond=item.split(' ',1);opener=(y+8,tag,cond);y+=52
   continue
  a,b,msg,typ=item
  ll,n=wrap(msg,abs(xs[a]-xs[b])-40)
  y+=34+(len(ll)-1)*26+13
  if typ=='call':active.append((a,b,y))
  elif typ=='ret':
   b0,a0,Y=active.pop();assert (a0,b0)==(a,b)
   bars.append((b0,a0,Y,y))
  arrows.append((a,b,ll,n,typ,y))
 assert not active and not opener
 bottom=y+21
 for x,name in zip(xs,actors):
  box(x-154,5,x+154,73,'#f7f9fc',navy,2,6)
  text(x,39,name,29,True,limit=287)
  line(x,73,x,bottom,grey,1.7,True)
 for (yy,tag,guard),end in frames:
  if end:
   box(18,yy,W-18,end,None,grey)
   poly([(18,yy),(117,yy),(117,yy+24),(102,yy+39),(18,yy+39)],'#eaf1fa',grey)
   text(64,yy+20,tag,24,True)
  else:line(18,yy,W-18,yy,grey,2,True)
  gx=560 if idx==22 else 202
  w=length('['+guard+']',24,True);box(gx-6,yy+3,gx+13+w,yy+37,'white','white')
  text(gx,yy+21,'['+guard+']',24,True,'lm')
 for a,b,ll,n,typ,yy in arrows:
  if typ=='event':box(xs[b]-8,yy,xs[b]+8,yy+19,'#e3eaff',blue)
 for a,b,Y,Z in bars:
  box(xs[b]-9,Y,xs[b]+9,Z,'#e3eaff',blue)
  if a in (0,3):box(xs[a]-9,Y-9,xs[a]+9,Z+9,'#e3eaff',blue)
 for a,b,ll,n,typ,yy in arrows:
  k=1 if a<b else -1
  def on(i):return any((i==v or (i==u and i in (0,3))) and Y<=yy<=Z for u,v,Y,Z in bars)
  x=xs[a]+(9*k if on(a) else 0);X=xs[b]-(9*k if on(b) or typ=="event" else 0)
  line(x,yy,X,yy,navy,2.5,typ=='ret')
  pts=[(X-15*k,yy-7),(X,yy),(X-15*k,yy+7)]
  if typ=='call':poly(pts,navy,navy)
  else:
   for a1,b1 in [pts[0],pts[2]]:line(a1,b1,X,yy,navy,2.5)
  for i,t in enumerate(reversed(ll)):
   cx=(x+X)/2;cy=yy-19-26*i
   if abs(X-x)>390:
    tw=length(t,n)/2+3;box(cx-tw,cy-14,cx+tw,cy+14,'white','white')
   text(cx,cy,t,n)
 fill,c=[('#eef3ff','#6685cc'),('#fff8e9','#c68825'),('#ecfaf4','#22996c')][(idx-12)%3]
 x=23;X=W-23;y=bottom+7
 poly([(x,y),(X-20,y),(X,y+20),(X,y+64),(x,y+64)],fill,c)
 line(X-20,y,X-20,y+20,c);line(X-20,y+20,X,y+20,c)
 text(43,y+33,'GUC-%02d'%no,24,True,'lm')
 text(165,y+33,note,25,False,'lm',X-198)
 assert y+67<1600
 im.crop((0,0,W*S,(y+67)*S)).save(OUT/f's{idx}.png')
def call(a,b,s):return (a,b,s,'call')
def ret(a,b,s):return (a,b,s,'ret')
def ev(a,b,s):return (a,b,s,'event')
def pair(no,title,ui,svc,A,B,guard,note):
 ops=[]
 for j,part in enumerate((A,B)):
  path,task,db,answer,status,result=part.split('|')
  if j and guard:ops.append('opt '+guard)
  ops.extend([call(0,1,path),call(1,2,task),call(2,3,db),ret(3,2,answer),ret(2,1,status),ret(1,0,result)])
  if j and guard:ops.append('end')
 draw(no,title,[ui,'API Gateway',svc+' Service',svc.lower()+' · PostgreSQL'],ops,note)
U='Web / Mobile';O='Cổng nhà xe';D='Ứng dụng tài xế';A='Cổng quản trị';I='Identity';T='Transport';B='Booking';P='Payment'

pair(1,'Đăng ký và xác minh tài khoản',U,I,'POST /auth/register|Chuyển hồ sơ đăng ký|Kiểm tra email, lưu yêu cầu xác minh|Trạng thái đăng ký|Đã nhận yêu cầu|Nhắc kiểm tra email','POST /auth/verify|Chuyển mã xác minh|Đối chiếu mã, kích hoạt và tạo phiên|Tài khoản đã xác minh|Thông tin phiên|Đăng nhập thành công','Người dùng gửi mã còn hiệu lực','Mã sai hoặc hết hạn không kích hoạt tài khoản. Người dùng có thể yêu cầu gửi lại mã.')
pair(1,'Đăng nhập và làm mới phiên',U,I,'POST /auth/login|Chuyển thông tin đăng nhập|Đọc tài khoản, lưu phiên nếu hợp lệ|Phiên và quyền|Cặp token|Mở giao diện theo vai trò','POST /auth/refresh|Chuyển refresh token|Thu hồi phiên cũ, tạo phiên thay thế|Mã phiên mới|Cặp token mới|Cập nhật phiên','Cần làm mới phiên','Nếu refresh token đã bị thu hồi được sử dụng lại, Identity thu hồi cả nhóm phiên liên quan.')
pair(1,'Khôi phục mật khẩu',U,I,'POST /auth/forgot-password|Chuyển địa chỉ email|Tạo yêu cầu nếu tài khoản hợp lệ|Kết quả xử lý|Phản hồi chung|Hướng dẫn kiểm tra email','POST /auth/reset-password|Chuyển mã và mật khẩu mới|Đổi mật khẩu và thu hồi phiên|Đã lưu thay đổi|Đặt lại thành công|Mở màn hình đăng nhập','Người dùng cung cấp mã hợp lệ','Phản hồi bước đầu không tiết lộ địa chỉ email có thuộc một tài khoản hay không.')
pair(1,'Xem và cập nhật hồ sơ',U,I,'GET /users/me|Chuyển yêu cầu kèm JWT|Đọc hồ sơ theo mã người dùng|Dữ liệu tài khoản|Hồ sơ hiện tại|Hiển thị biểu mẫu','PATCH /users/me|Chuyển các trường đã sửa|Lưu thông tin hợp lệ|Hồ sơ mới|Kết quả cập nhật|Hiển thị thay đổi','Người dùng lưu thay đổi','Tài khoản được xác định từ phiên đăng nhập. Việc xác minh số điện thoại có quy trình riêng.')
draw(1,'Xác minh số điện thoại trong hồ sơ',[U,'Identity Service','identity · PostgreSQL','Dịch vụ SMS'],[call(0,1,'POST /users/me/phone-verification'),call(1,2,'Lưu yêu cầu xác minh'),ret(2,1,'Mã yêu cầu'),call(1,3,'Gửi mã đến số điện thoại trong hồ sơ'),ret(3,1,'Đã tiếp nhận tin nhắn'),ret(1,0,'202 Accepted'),'opt Khách nhập mã xác minh',call(0,1,'POST /users/me/phone-verification/verify'),call(1,2,'Đối chiếu mã và xác nhận số'),ret(2,1,'Số đã xác minh'),ret(1,0,'204 No Content'),'end'],'Nếu dịch vụ SMS không khả dụng, Identity báo lỗi và không xác nhận số điện thoại.')
pair(1,'Đổi mật khẩu và đăng xuất',U,I,'POST /users/me/password|Chuyển mật khẩu cũ và mới|Đổi mật khẩu nếu xác thực đúng|Đã thu hồi các phiên|Đổi mật khẩu thành công|Yêu cầu đăng nhập lại','POST /auth/logout|Chuyển yêu cầu kết thúc phiên|Thu hồi phiên của người dùng|Đã thu hồi|Đăng xuất thành công|Xóa thông tin phiên','Người dùng đăng nhập lại rồi chọn đăng xuất','Đổi mật khẩu và đăng xuất đều làm mất hiệu lực của phiên làm mới.')
pair(2,'Tìm chuyến và xem điểm đón trả',U,T,'GET /trips|Chuyển tiêu chí tìm chuyến|Lọc theo hành trình và ngày đi|Chuyến đang mở bán|Kết quả tìm kiếm|Hiển thị giờ đi và giá','GET /trips/{id}/stops|Chuyển mã chuyến|Đọc điểm dừng theo thứ tự|Các điểm đón và trả|Dữ liệu hành trình|Hiển thị điểm dừng','Khách chọn một chuyến','Khi không có chuyến phù hợp, khách có thể đổi ngày đi hoặc hành trình rồi tìm lại.')
pair(3,'Xem sơ đồ và giữ ghế',U,B,'GET /trips/{id}/seats|Chuyển mã chuyến|Đọc trạng thái ghế của chuyến|Ghế và giá vé|Sơ đồ ghế|Hiển thị ghế còn trống','POST /trips/{id}/seat-holds|Chuyển danh sách ghế|Kiểm tra và giữ cả nhóm ghế|Lượt giữ và thời hạn|Mã giữ ghế|Bắt đầu đếm ngược','Khách xác nhận các ghế đã chọn','Nếu một ghế không còn trống, hệ thống từ chối cả lượt giữ để khách chọn lại.')
pair(3,'Đổi ghế và giải phóng lượt giữ',U,B,'PUT /seat-holds/{token}|Chuyển lựa chọn mới|Kiểm tra lượt giữ và thay nhóm ghế|Lượt giữ sau thay đổi|Ghế và giá mới|Cập nhật lựa chọn','DELETE /seat-holds/{token}|Chuyển yêu cầu bỏ giữ|Giải phóng ghế đang giữ|Trạng thái mới|Đã bỏ giữ|Đóng bước đặt chỗ','Khách bỏ lượt giữ trước khi tạo đơn','Mã giữ ghế phải thuộc người đang đặt. Lượt giữ hết hạn không thể dùng để tạo đơn.')
pair(3,'Áp dụng ưu đãi và tạo đơn đặt vé',U,B,'POST /coupons/quote|Chuyển mã và thông tin đơn|Đọc điều kiện áp dụng|Quy tắc giảm giá|Số tiền được giảm|Hiển thị giá dự kiến','POST /bookings|Chuyển mã giữ và hành khách|Kiểm tra ghế, lưu đơn và các mục vé|Mã đơn và trạng thái|Tổng tiền đã chốt|Mở chi tiết đơn','Khách xác nhận đặt vé sau khi xem giá','Mã giảm giá là tùy chọn. Booking kiểm tra lại giá và hạn giữ ghế khi tạo đơn.')
draw(3,'Xác nhận đơn theo phương thức thanh toán',[U,'API Gateway','Booking Service','booking · PostgreSQL'],[call(0,1,'POST /bookings'),call(1,2,'Chuyển phương thức trả tiền'),'alt PREPAID – khách trả trước',call(2,3,'Lưu đơn chờ thanh toán'),ret(3,2,'PENDING_PAYMENT'),'else PAY_LATER được phép',call(2,3,'Lưu đơn và phát hành vé'),ret(3,2,'CONFIRMED'),'end',ret(2,1,'Mã đơn và trạng thái'),ret(1,0,'Hiển thị bước tiếp theo')],'Hai nhánh mô tả cùng thao tác tạo đơn. Khách không cần gửi yêu cầu đặt vé lần thứ hai.')
pair(3,'Khởi tạo và kiểm tra thanh toán SePay',U,P,'POST /bookings/{id}/payments|Chuyển mã đơn và kênh trả|Đối chiếu đơn, lưu giao dịch|Mã thanh toán|Thông tin thanh toán|Mở trang SePay','GET /payments/{id}|Chuyển mã giao dịch|Đọc trạng thái đã ghi nhận|Trạng thái thanh toán|Kết quả hiện tại|Cập nhật màn hình','Khách quay lại từ SePay','Việc trở về từ trang SePay không chứng minh giao dịch thành công. Máy chủ xác minh kết quả.')
draw(3,'Xử lý IPN và phát hành vé trả trước',['SePay','Payment Service','RabbitMQ','Booking Service'],['alt IPN hợp lệ và giao dịch mới khớp số tiền',call(0,1,'POST IPN kèm khóa bí mật'),ret(1,0,'200 OK sau khi ghi nhận'),ev(1,2,'PaymentSucceeded'),ev(2,3,'Chuyển sự kiện thanh toán'),ev(3,2,'TicketIssued sau khi cấp vé'),'else Khóa xác thực không hợp lệ',call(0,1,'POST IPN'),ret(1,0,'401 Unauthorized'),'end'],'Payment ghi sự kiện vào outbox. Booking chỉ cấp vé sau khi đối chiếu đơn và khoản đã thu.')
draw(3,'Đối chiếu thanh toán khi chưa có kết quả',[U,'API Gateway','Payment Service','SePay'],[call(0,1,'POST /payments/{id}/reconcile'),call(1,2,'Chuyển mã thanh toán'),call(2,3,'Tra cứu giao dịch SePay'),ret(3,2,'Kết quả từ nhà cung cấp'),ret(2,1,'Trạng thái sau đối chiếu'),ret(1,0,'Cập nhật đơn hiển thị')],'Đối chiếu dùng mã giao dịch đã có. Người dùng không cần tạo một khoản thanh toán mới.')
pair(4,'Xem đơn đặt và vé điện tử',U,B,'GET /bookings|Chuyển bộ lọc của khách|Đọc đơn thuộc tài khoản|Danh sách đơn|Đơn theo trang|Hiển thị lịch sử','GET /bookings/{id}/tickets|Chuyển mã đơn|Kiểm tra chủ đơn, đọc vé|Các vé đã phát hành|Thông tin vé|Hiển thị vé và mã QR','Khách mở vé của đơn đã chọn','Khách chỉ xem được vé thuộc tài khoản của mình. Đơn chờ thanh toán có thể chưa có vé.')
pair(4,'Tra cứu vé không cần đăng nhập',U,B,'POST /tickets/lookup|Chuyển mã và dữ liệu xác minh|Đối chiếu với thông tin đặt vé|Đơn hoặc vé phù hợp|Quyền tra cứu tạm thời|Hiển thị mã vé','GET /tickets/lookup/{code}|Chuyển mã vé và token|Đọc vé trong phạm vi đã cấp|Chi tiết vé|Dữ liệu được phép xem|Mở vé điện tử','Thông tin xác minh trùng khớp','Quyền tra cứu có thời hạn và chỉ áp dụng cho đơn đã được xác minh.')
pair(5,'Xem phí và xác nhận hủy vé',U,B,'POST /bookings/{id}/cancellation-preview|Chuyển các vé cần hủy|Đọc giá đã trả và chính sách|Giá và điều kiện hủy|Phí và số tiền hoàn|Hiển thị bản tính trước','POST /bookings/{id}/cancel|Chuyển xác nhận hủy|Hủy vé, cập nhật ghế và đơn|Kết quả hủy|Trạng thái đơn mới|Hiển thị khoản cần hoàn','Khách đồng ý với phí hủy','Bước xem trước chưa giải phóng ghế. Nếu đủ điều kiện, Booking phát sự kiện RefundRequested.')
pair(5,'Kiểm tra và ghi nhận chuyển tiền hoàn',A,P,'GET /admin/refunds|Chuyển bộ lọc khoản hoàn|Tra cứu khoản hoàn cần xử lý|Danh sách khoản hoàn|Chi tiết đối chiếu|Kiểm tra người nhận','PUT /admin/refunds/{id}/transfer|Chuyển mã tham chiếu|Ghi nhận kết quả chuyển tiền|Khoản hoàn đã cập nhật|Trạng thái hoàn|Hiển thị kết quả','Nhân viên đã chuyển tiền và có mã tham chiếu','Nhân viên thực hiện chuyển khoản bên ngoài hệ thống rồi ghi nhận mã giao dịch để đối chiếu.')
pair(6,'Xem và đánh dấu thông báo đã đọc',U,'Notification','GET /notifications|Chuyển yêu cầu phân trang|Đọc thông báo của người dùng|Danh sách thông báo|Dữ liệu theo trang|Hiển thị hộp thông báo','PATCH /notifications/{id}/read|Chuyển mã thông báo|Ghi thời điểm đọc|Trạng thái đã đọc|Xác nhận cập nhật|Cập nhật số chưa đọc','Người dùng đánh dấu đã đọc','Mỗi người chỉ được cập nhật trạng thái đọc của thông báo thuộc tài khoản mình.')
pair(7,'Xem và sửa hồ sơ nhà xe',O,T,'GET /operator/organization|Chuyển danh tính nhân viên|Đọc tổ chức theo phạm vi quyền|Hồ sơ nhà xe|Thông tin tổ chức|Hiển thị hồ sơ','PATCH /operator/organization|Chuyển thông tin thay đổi|Lưu hồ sơ đã kiểm tra|Dữ liệu mới|Xác nhận thay đổi|Làm mới hồ sơ','Nhân viên có quyền sửa hồ sơ','Phạm vi cập nhật được xác định từ tổ chức của nhân viên đang đăng nhập.')
pair(7,'Cấp và cập nhật tài khoản nhân viên',O,I,'POST /operator/staff|Chuyển hồ sơ nhân viên|Lưu tài khoản và quan hệ tổ chức|Mã nhân viên|Kết quả tạo|Bổ sung vào danh sách','PATCH /operator/staff/{id}|Chuyển dữ liệu cần sửa|Kiểm tra tổ chức và cập nhật|Hồ sơ đã lưu|Kết quả thay đổi|Cập nhật danh sách','Nhà xe điều chỉnh thông tin nhân viên','Tài khoản đăng nhập do Identity quản lý. Hồ sơ phục vụ phân công tài xế thuộc Transport.')
pair(8,'Thêm phương tiện và cấu hình sơ đồ ghế',O,T,'POST /operator/buses|Chuyển hồ sơ phương tiện|Kiểm tra biển số và lưu xe|Mã xe mới|Thông tin xe|Mở cấu hình ghế','PUT /operator/buses/{id}/seats|Chuyển sơ đồ ghế|Kiểm tra mã, tầng và vị trí|Sơ đồ đã lưu|Cấu hình ghế mới|Hiển thị sơ đồ xe','Nhà xe lưu sơ đồ ghế của xe','Mã ghế và vị trí không được trùng trong cùng xe. Ghế trên chuyến được tạo khi công bố lịch.')
pair(8,'Quản lý hồ sơ và trạng thái tài xế',O,T,'POST /operator/drivers|Chuyển thông tin tài xế|Kiểm tra hồ sơ và lưu tài xế|Mã hồ sơ|Tài xế mới|Cập nhật danh sách','POST /operator/drivers/{id}/deactivate|Chuyển mã tài xế|Kiểm tra ràng buộc và đổi trạng thái|Kết quả cập nhật|Trạng thái mới|Hiển thị ngừng hoạt động','Nhà xe ngừng sử dụng hồ sơ đủ điều kiện','Nhà xe có thể kích hoạt lại hồ sơ. Việc ngừng hoạt động khác với xóa tài xế.')
pair(9,'Tạo tuyến và sắp xếp điểm dừng',O,T,'POST /operator/routes|Chuyển điểm đầu và cuối|Kiểm tra mã tuyến, lưu tuyến|Mã tuyến mới|Hồ sơ tuyến|Mở danh sách điểm dừng','PUT /operator/routes/{id}/stops|Chuyển thứ tự đón trả|Lưu danh sách điểm dừng|Thứ tự đã cập nhật|Hành trình mới|Hiển thị tuyến','Nhân viên cấu hình các điểm dừng','Trong một tuyến, mỗi điểm dừng và mỗi số thứ tự chỉ xuất hiện một lần.')
pair(10,'Kiểm tra phân công và tạo chuyến',O,T,'POST /operator/trips/assignment-availability|Chuyển khoảng giờ chạy|Đọc lịch xe và tài xế|Các lịch liên quan|Khả năng phân công|Chọn xe và tài xế','POST /operator/trips|Chuyển tuyến, giờ và giá|Kiểm tra lịch và lưu chuyến|Mã chuyến|Chuyến vừa tạo|Hiển thị trên lịch','Nhân viên xác nhận tạo chuyến đơn','Kết quả kiểm tra trước chỉ hỗ trợ chọn tài nguyên. Khi lưu chuyến, hệ thống kiểm tra lại lịch.')
pair(10,'Lập lịch lặp và rà soát lịch chạy',O,T,'POST /operator/trips/recurring|Chuyển lịch và quy tắc lặp|Kiểm tra lịch của từng ngày|Kết quả tạo chuyến|Kết quả theo lịch|Hiển thị phản hồi','GET /operator/trips/schedule|Chuyển khoảng ngày|Đọc chuyến theo nhà xe|Các chuyến trong kỳ|Lịch chạy|Kiểm tra lịch vừa tạo','','Lập lịch tạo các chuyến riêng. Nhà xe vẫn cần công bố những chuyến đủ điều kiện mở bán.')
draw(10,'Công bố chuyến và khởi tạo tồn ghế',[O,'Transport Service','RabbitMQ','Booking Service'],[call(0,1,'POST /operator/trips/{id}/publish'),ret(1,0,'Đã công bố chuyến'),ev(1,2,'TripPublished'),ev(2,3,'Thông tin chuyến và ghế'),'opt Booking đã khởi tạo tồn ghế',ev(3,2,'TripInventoryReady'),ev(2,1,'Xác nhận tồn ghế sẵn sàng'),'end',call(0,1,'GET /operator/trips'),ret(1,0,'Trạng thái chuyến mới')],'Transport và Booking trao đổi sự kiện qua RabbitMQ. Phản hồi công bố chưa xác nhận tồn ghế.')
draw(11,'Xem chuyến được phân công và danh sách khách',[D,'API Gateway','Transport Service','Booking Service'],['loop Mỗi 30 giây khi màn hình Chuyến của tôi đang mở',call(0,1,'GET /driver/trips'),call(1,2,'Tìm chuyến được phân công'),ret(2,1,'Lịch của tài xế'),ret(1,0,'Danh sách chuyến'),'end','opt Tài xế chọn chuyến',call(0,1,'GET /operator/trips/{id}/manifest'),call(1,3,'Kiểm tra quyền và đọc danh sách khách'),ret(3,1,'Hành khách và tình trạng vé'),ret(1,0,'Hiển thị danh sách khách'),'end'],'Phạm vi truy cập của tài xế phụ thuộc vào phân công, không chỉ vào mã chuyến được gửi lên.')
pair(11,'Kiểm tra vé và xác nhận lên xe',D,B,'POST /tickets/validate|Chuyển mã QR hoặc mã vé|Đọc vé và kiểm tra chuyến|Trạng thái hiện tại|Kết quả xác thực vé|Hiển thị thông tin khách','POST /tickets/{id}/check-in|Chuyển yêu cầu xác nhận|Ghi thời điểm lên xe|Vé đã kiểm soát|Kết quả check-in|Cập nhật danh sách','Vé hợp lệ và tài xế xác nhận đón khách','Bước kiểm tra không đổi trạng thái vé. Yêu cầu check-in phải tránh ghi nhận cùng một vé hai lần.')
pair(11,'Cập nhật trạng thái vận hành chuyến',D,T,'GET /driver/assignments|Chuyển danh tính tài xế|Đọc phân công của tài xế|Phân công hiện tại|Các chuyến được giao|Chọn chuyến cần xử lý','POST /operator/trips/{id}/status-transitions|Chuyển trạng thái đích|Kiểm tra và lưu bước chuyển|Trạng thái mới|Kết quả vận hành|Cập nhật màn hình','Người thực hiện có quyền chuyển trạng thái','Máy chủ kiểm tra trạng thái hiện tại trước khi cho phép khởi hành hoặc kết thúc chuyến.')
draw(12,'Hủy chuyến và xử lý đơn bị ảnh hưởng',['Transport Service','RabbitMQ','Booking Service','booking · PostgreSQL'],[ev(0,1,'TripCancelled'),ev(1,2,'Chuyển mã chuyến bị hủy'),call(2,3,'Dừng bán, hủy vé và giải phóng ghế'),ret(3,2,'Đã cập nhật tồn ghế'),'alt Đơn trả trước đã thanh toán',call(2,3,'Ghi số tiền hoàn bằng tổng tiền'),ret(3,2,'REFUND_PENDING'),'else Đơn chờ thanh toán hoặc đã xác nhận trả sau',call(2,3,'Hủy đơn, không tính phí'),ret(3,2,'CANCELLED'),'end'],'Sau khi nhà xe hủy chuyến, trạng thái chờ hoàn không đồng nghĩa khách đã nhận được tiền.')
pair(11,'Tra cứu đơn và hành khách của nhà xe',O,B,'GET /operator/bookings|Chuyển bộ lọc tra cứu|Đọc đơn trong tổ chức|Đơn theo điều kiện|Danh sách phân trang|Hiển thị kết quả','GET /operator/trips/{id}/manifest|Chuyển mã chuyến|Đọc vé và hành khách|Danh sách theo chuyến|Ghế và hành khách|Đối chiếu danh sách','Nhân viên mở danh sách của chuyến','Nhân viên chỉ được xem dữ liệu của nhà xe trong phạm vi quyền đã cấp.')
pair(13,'Quản lý trạng thái và phân quyền tài khoản',A,I,'PATCH /admin/users/{id}/status|Chuyển trạng thái đích|Kiểm tra quyền, cập nhật tài khoản|Trạng thái mới|Kết quả cập nhật|Làm mới hồ sơ','PUT /admin/users/{id}/roles|Chuyển bộ vai trò mới|Thay vai trò và thu hồi phiên|Quyền đã cập nhật|Xác nhận phân quyền|Hiển thị bộ vai trò','Quản trị viên thay đổi vai trò','Sau khi thay vai trò, phiên cũ bị thu hồi để lần đăng nhập tiếp theo sử dụng quyền mới.')
draw(13,'Tạo tổ chức và thêm thành viên',[A,'API Gateway','Transport Service','Identity Service'],[call(0,1,'POST /admin/organizations'),call(1,2,'Kiểm tra và lưu nhà xe'),ret(2,1,'Mã tổ chức'),ret(1,0,'Hồ sơ nhà xe'),'loop Từng tài khoản được thêm vào tổ chức',call(0,1,'POST /admin/organizations/{id}/members'),call(1,3,'Liên kết tài khoản với tổ chức và kiểm tra quyền'),ret(3,1,'Quan hệ thành viên'),ret(1,0,'Cập nhật danh sách'),'end'],'Transport quản lý nhà xe. Identity lưu quan hệ thành viên thông qua mã tổ chức.')
draw(14,'Thiết lập và tra cứu mã giảm giá',['Quản trị viên','API Gateway','Booking Service','Web / Mobile'],[call(0,1,'PUT /admin/coupons'),call(1,2,'Kiểm tra và lưu mã'),ret(2,1,'Điều kiện áp dụng'),ret(1,0,'Kết quả lưu mã'),call(3,1,'GET /trips/{id}/coupons'),call(1,2,'Lọc ưu đãi của chuyến'),ret(2,1,'Ưu đãi hợp lệ'),ret(1,3,'Danh sách mã khách có thể chọn')],'Quản trị mã dùng API. Booking tính lại mức giảm khi khách gửi yêu cầu tạo đơn.')
pair(15,'Tra cứu giao dịch và lịch sử kiểm toán',A,P,'GET /admin/payments|Chuyển bộ lọc giao dịch|Đọc thanh toán theo điều kiện|Các khoản phù hợp|Danh sách giao dịch|Chọn khoản cần tra soát','GET /admin/payments/{id}/audit|Chuyển mã thanh toán|Đọc dấu vết giao dịch|Lịch sử liên quan|Thông tin kiểm toán|Đối chiếu diễn biến','Quản trị viên mở lịch sử của giao dịch','Tra cứu lịch sử không thay đổi kết quả thanh toán. Đơn và khoản hoàn có lịch sử riêng.')
pair(15,'Tổng hợp quyết toán và lập khoản chi',A,P,'GET /admin/settlements|Chuyển điều kiện lọc|Đọc các khoản quyết toán|Số tiền theo nhà xe|Dữ liệu đối soát|Kiểm tra kỳ chi trả','POST /admin/payouts|Chuyển kỳ và số tiền|Lưu khoản chi cho nhà xe|PENDING|Đã tạo khoản chi|Hiển thị chờ xử lý','Người có quyền tài chính xác nhận lập khoản chi','Tạo khoản chi chưa xác nhận tiền đã được chuyển. Nhà xe đối chiếu riêng khi nhận tiền.')
pair(15,'Đối soát và xác nhận tiền quyết toán',O,P,'GET /operator/settlements|Chuyển phạm vi nhà xe|Đọc quyết toán của tổ chức|Các khoản quyết toán|Số tiền và trạng thái|Đối chiếu số tiền','PUT /operator/settlements/{id}/receipt|Chuyển tham chiếu nhận tiền|Kiểm tra và lưu biên nhận|Biên nhận đã lưu|Kết quả xác nhận|Hiển thị đã nhận tiền','Nhà xe đã đối chiếu và nhận tiền','Mỗi khoản quyết toán có tối đa một biên nhận. Người xác nhận cần có quyền tài chính.')
pair(16,'Báo cáo doanh thu và đơn đặt vé','Cổng báo cáo','Reporting','GET /reports/revenue|Chuyển kỳ và múi giờ|Đọc dữ liệu doanh thu|Số liệu trong kỳ|Doanh thu và khoản hoàn|Hiển thị tổng hợp','GET /reports/bookings|Chuyển phạm vi báo cáo|Tổng hợp dữ liệu đơn|Kết quả theo kỳ|Thống kê đơn đặt|Đối chiếu số đơn','Người xem cần phân tích số đơn','Reporting dùng dữ liệu tổng hợp từ sự kiện. Số liệu có thể cập nhật sau thời điểm giao dịch.')
pair(16,'Theo dõi tỷ lệ lấp đầy và doanh thu nhà xe',O,'Reporting','GET /reports/occupancy|Chuyển bộ lọc thời gian|Đọc sức chứa và tồn ghế|Số liệu theo chuyến|Tỷ lệ lấp đầy|Hiển thị kết quả','GET /reports/revenue|Chuyển kỳ của nhà xe|Lọc doanh thu theo tổ chức|Doanh thu trong kỳ|Kết quả tổng hợp|So sánh với mức lấp đầy','Nhân viên có quyền xem doanh thu','Báo cáo nhà xe chỉ sử dụng số liệu trong phạm vi tổ chức được cấp quyền.')

import json
(OUT/'list.json').write_text(json.dumps(figs,ensure_ascii=False),encoding='utf8')
