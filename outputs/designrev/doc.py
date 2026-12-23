import docx,json,sys,zipfile,re
from lxml import etree as E
from pathlib import Path
o=Path('outputs/designrev')
src=Path('Bao-cao-PBL6_Hoan-thien.docx')
dest=Path('Bao-cao-PBL6_Thiet-ke.docx') if len(sys.argv)>1 else o/'review.docx'
d=docx.Document(src);ps=d.paragraphs
def setp(p,s):
 a=p._p.xpath('.//w:t');assert a and not p._p.xpath('.//w:fldChar')
 a[0].text=s
 for e in a[1:]:e.text=''
def c(i,j,k,s):
 cell=d.tables[i].rows[j].cells[k]
 if isinstance(s,str):s=[s]
 assert len(s)==len(cell.paragraphs),(i,j,k)
 for p,t in zip(cell.paragraphs,s):setp(p,t)
for i,s in {
269:'Mỗi nhóm Use Case (GUC) mô tả một mục tiêu nghiệp vụ và liên kết với các mã UC tương ứng trong SRS. Đặc tả xác định tác nhân, điều kiện thực hiện, luồng chính, các trường hợp ngoại lệ và trạng thái dữ liệu sau mỗi thao tác.',
303:'Các chức năng mở rộng bao gồm đổi vé, đánh giá chuyến đi, xử lý khiếu nại, lựa chọn kênh thông báo và xuất báo cáo. Bảng 22 mô tả phạm vi của từng chức năng theo SRS.',
405:'Quản trị viên xem doanh thu, phí nền tảng, số đơn, số tiền hoàn và tỷ lệ lấp đầy theo kỳ và theo nhà xe. Khi tạo mã giảm giá, quản trị viên thiết lập mức giảm, điều kiện áp dụng, thời hạn và phạm vi sử dụng (GUC-14).',
436:'Khách hàng xem thông báo về đơn đặt vé và chuyến xe trong mục Thông báo (GUC-06). Hệ thống chỉ hiển thị thông báo của tài khoản đang đăng nhập. Nếu thao tác đánh dấu đã đọc thất bại, thông báo vẫn ở trạng thái chưa đọc.',
457:'Nhân viên lập lịch, phân công xe và tài xế, mở bán hoặc hủy chuyến theo quyền được cấp (GUC-10, GUC-12). Không cho phép hủy chuyến đã hoàn thành.',
469:'Tài xế chỉ được xem và vận hành các chuyến được phân công. Từ danh sách chuyến, tài xế chọn chuyến để xem hành khách, kiểm vé và cập nhật trạng thái hành trình theo GUC-11.',
471:'Màn hình Chuyến của tôi tự làm mới sau mỗi 30 giây. Mỗi chuyến hiển thị mã chuyến, tuyến, biển số xe, giờ đi, giờ đến và trạng thái. Trên Driver App, danh sách hành khách hiển thị họ tên, số ghế, trạng thái lên xe và tổng số khách đã lên xe.',
474:'Trong quy trình đón khách, kiểm tra hiệu lực vé và xác nhận hành khách lên xe là hai thao tác riêng biệt.',
475:'Tài xế chọn chuyến được phân công trên Driver App, sau đó quét mã QR hoặc nhập mã vé. Booking kiểm tra quyền của tài xế, đối chiếu chuyến và trạng thái vé. Bước này giữ nguyên trạng thái vé.',
476:'Với vé hợp lệ, tài xế xác nhận hành khách lên xe. Booking chuyển vé sang CHECKED_IN và cập nhật danh sách hành khách. Nếu vé sai chuyến, đã hủy hoặc đã sử dụng, ứng dụng hiển thị lý do từ chối và giữ nguyên số khách đã lên xe.',
477:'Tài xế cập nhật trạng thái chuyến theo trình tự đón khách, khởi hành, di chuyển, đến nơi và hoàn thành. Ứng dụng cho phép thao tác từ 60 phút trước giờ khởi hành và ẩn thao tác khi chuyến đã vào lịch sử. Transport kiểm tra phân công, phiên bản và trạng thái trước khi lưu.'
}.items():setp(ps[i],s)
c(7,3,1,'Must have (áp dụng mã giảm giá thuộc mức Should have)')
c(18,3,1,'Should have')
c(15,4,1,'Nhân viên có quyền vận hành trong nhà xe hoặc tài xế được phân công cho chuyến đã chọn.')
c(15,5,1,'Sau khi xác nhận lên xe, vé chuyển sang CHECKED_IN và danh sách hành khách được cập nhật.')
c(15,6,1,['1. Chọn chuyến và xem danh sách hành khách theo quyền.','2. Quét mã QR hoặc nhập mã vé. Booking kiểm tra quyền, chuyến và hiệu lực vé mà không đổi trạng thái vé.','3. Xác nhận hành khách lên xe. Hệ thống ghi nhật ký và cập nhật danh sách.','4. Cập nhật trạng thái chuyến theo trình tự vận hành.'])
c(15,7,1,'Từ chối vé sai chuyến, đã hủy hoặc đã sử dụng. Không ghi nhận một vé hai lần. Nếu người dùng không có quyền hoặc bước chuyển không hợp lệ, giữ nguyên trạng thái chuyến.')
c(16,4,1,'Nhân viên có quyền hủy chuyến trong phạm vi nhà xe. Chuyến chưa hoàn thành và đủ điều kiện hủy.')
c(16,6,1,['1. Nhân viên chọn chuyến, nhập lý do và xác nhận hủy.','2. Transport kiểm tra nhà xe, quyền, phiên bản và trạng thái chuyến.','3. Transport chuyển chuyến sang CANCELLED và phát sự kiện TripCancelled.','4. Booking dừng bán, giải phóng ghế, hủy vé và xử lý đơn. Hệ thống thông báo cho khách và khởi tạo hoàn tiền cho khoản trả trước đã thu.'])
c(16,7,1,'Từ chối hủy nếu chuyến đã hoàn thành, sai nhà xe, thiếu quyền hoặc xung đột phiên bản. Khi từ chối, giữ nguyên chuyến, đơn và vé. Vé trả sau chưa thu tiền không phát sinh khoản hoàn. Khoản hoàn chỉ hoàn tất sau khi ghi nhận chuyển khoản.')
for j,s in enumerate(['Phạm vi thiết kế','Chọn chuyến hoặc ghế mới, tính chênh lệch giá và cập nhật vé sau khi xử lý khoản chênh lệch.','Hành khách gửi hoặc sửa đánh giá. Quản trị viên kiểm duyệt nội dung trước khi công bố.','Tiếp nhận yêu cầu, phân công nhân viên, phản hồi khách hàng và đóng khiếu nại.','Chọn kênh nhận thông báo theo loại sự kiện và lưu lựa chọn của từng tài khoản.','Xuất dữ liệu ra tệp CSV theo bộ lọc và phạm vi truy cập của người dùng.']):c(21,j,1,s)
c(32,2,2,'Tài xế quét mã QR hoặc nhập mã vé. Booking kiểm tra quyền, chuyến và hiệu lực vé. Trạng thái vé không đổi.')
c(32,3,2,'Booking chỉ chuyển vé hợp lệ sang CHECKED_IN khi tài xế xác nhận. Vé sai chuyến, đã hủy hoặc đã sử dụng bị từ chối.')
c(33,1,2,'Transport kiểm tra nhà xe, quyền, phiên bản và trạng thái chuyến. Nếu đủ điều kiện, Transport hủy chuyến và phát sự kiện TripCancelled.')
c(33,4,1,'Từ chối hủy')
c(33,4,2,'Transport từ chối hủy nếu chuyến đã hoàn thành, sai nhà xe, thiếu quyền hoặc xung đột phiên bản. Hệ thống giữ nguyên dữ liệu và tải lại lịch chuyến.')

c(51,9,5,'Cho phép người dùng chọn ghi nhớ đăng nhập trên thiết bị.')
c(51,11,5,'Chọn nhà cung cấp để đăng nhập.')
c(51,21,4,'Hiển thị hướng dẫn đăng nhập theo nhà cung cấp đã chọn.')
c(51,21,6,'Nếu không thể tiếp tục, hướng dẫn đăng nhập bằng email hoặc số điện thoại.')
c(57,17,5,'Nhập ghi chú tùy chọn, tối đa 160 ký tự.')
c(73,26,1,'Kiểm tra quyền và trạng thái chuyến trước khi gửi yêu cầu hủy.')
c(73,26,6,'Từ chối hủy chuyến đã hoàn thành. Hiển thị lý do và tải lại lịch chuyến.')
c(75,1,2,'[1] Tra cứu đơn đặt vé trong phạm vi nhà xe. [2] Chọn chuyến cần vận hành. [3] Xem danh sách hành khách và trạng thái lên xe. [4] Kiểm tra hiệu lực vé và xác nhận hành khách lên xe.')
c(75,2,2,'[1] Mở /operator/bookings. [2] Chọn chuyến tại /operator/bookings/trips. [3] Xem hành khách tại /operator/bookings/trips/:tripId/passengers. [4] Nhân viên có quyền vận hành chọn chức năng kiểm vé cho chuyến đang xem.')
c(75,12,5,'Kiểm tra hiệu lực vé và giữ nguyên trạng thái vé.')
for j,s in {
1:'Với thao tác đăng ký và kích hoạt tài khoản, thời gian phản hồi p95 phải dưới 1,2 giây và p99 dưới 2,4 giây.',
2:'Với thao tác xem ghế và giữ ghế, thời gian phản hồi p95 phải dưới 1 giây và p99 dưới 2 giây.',
3:'Tỷ lệ lỗi ngoài dự kiến phải bằng 0 trong 10 kịch bản hiệu năng trên môi trường Docker cục bộ.',
7:'Hệ thống phải kiểm tra dữ liệu đầu vào và sử dụng truy vấn tham số hóa để phòng ngừa SQL Injection.',
8:'Phản hồi API không được chứa mật khẩu, giá trị băm mật khẩu hoặc salt.',
11:'Hệ thống phải xử lý đồng thời các yêu cầu đăng ký trong kịch bản tăng tải đến 30 người dùng ảo.',
23:'Khi nhiều khách cùng yêu cầu giữ một ghế trống trên cùng chuyến, chỉ một yêu cầu được phép thành công.',
24:'Khi khách gửi lại cùng yêu cầu với cùng Idempotency-Key, hệ thống phải trả về kết quả đã ghi nhận và không tạo thêm lượt giữ ghế.',
25:'Hệ thống phải hỗ trợ sao lưu sáu cơ sở dữ liệu PostgreSQL và tạo mã kiểm tra SHA-256 cho từng tệp sao lưu.'
}.items():c(79,j,2,s)
c(75,19,4,'Hiện thông tin vé hợp lệ và chờ xác nhận lên xe.')
c(75,20,4,'Hiển thị trạng thái CHECKED_IN và cập nhật danh sách hành khách.')
c(75,20,6,'Giữ nguyên danh sách và hiển thị lý do từ chối.')
for i,title in [(475,'Kiểm tra vé. '),(476,'Xác nhận lên xe. '),(477,'Cập nhật hành trình. ')]:
 r=ps[i].runs
 r[1].text=r[0].text
 r[0].text=title
if len(sys.argv)>1:
 pg=json.loads((o/'pages.json').read_text(encoding='utf-8-sig'))
 for p in d.paragraphs:
  m=re.search(r'PAGEREF\s+(\w+)',' '.join(p._p.xpath('.//w:instrText/text()')))
  if m:p._p.xpath('.//w:t')[-1].text=str(pg[m[1]])
with zipfile.ZipFile(src) as a,zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED) as b:
 for n in a.namelist():b.writestr(n,E.tostring(d._element,encoding='UTF-8',xml_declaration=True,standalone=True) if n=='word/document.xml' else a.read(n))



