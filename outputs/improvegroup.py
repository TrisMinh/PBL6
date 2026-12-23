from pathlib import Path
p=Path('outputs/groups.py')
s=p.read_text(encoding='utf-8-sig').replace('21- Kết quả tổng hợp\n10-','21- Kết quả tổng hợp\n11* Dựng báo cáo\n10-').replace('  row[0]=str','  assert stop>=row[0]\n  row[0]=str').replace('loop Chưa giữ được ghế và khách còn muốn đặt','loop Lặp đến khi giữ được toàn bộ ghế').replace('Từ chối lên xe','Từ chối check-in').replace('01 Gửi mã chuyến và lý do','01 Gửi mã chuyến và lý do').replace('loop Còn lượt thử và chưa xác minh','loop Chưa xác minh và còn lượt thử').replace('12 Cập nhật hồ sơ|Hồ sơ mới\n12 Đăng xuất|Đã thu hồi phiên','alt Sửa thông tin\n12 Cập nhật hồ sơ|Hồ sơ mới\nelse Kết thúc phiên\n12 Đăng xuất|Đã thu hồi phiên\nend')
s=s.replace('y+=49+(len(ll)-1)*27','y+=(44 if no in (1,3) else 49)+(len(ll)-1)*27').replace('y+=17;fr.append','y+=14;fr.append')
p.write_text(s,encoding='utf8')
p=Path('outputs/groupdoc.py')
s=p.read_text(encoding='utf-8-sig').replace('13.8 if i==0 else 15.3','14.7 if i==0 else 15.6')
p.write_text(s,encoding='utf8')
