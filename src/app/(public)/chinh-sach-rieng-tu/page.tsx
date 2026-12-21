import type { Metadata } from "next";
import Link from "next/link";
import { ContactLink, LegalPage, LegalSection } from "@/components/legal/legal-page";

// Ngày hiệu lực riêng của chính sách (điều khoản dùng LEGAL_EFFECTIVE).
const PRIVACY_EFFECTIVE = "06/12/2026";

export const metadata: Metadata = {
  title: "Chính sách quyền riêng tư",
  description: "NiStudy thu thập, lưu trữ và bảo vệ dữ liệu của bạn như thế nào, và cách bạn xóa dữ liệu đó.",
};

const ul = "list-disc space-y-2 pl-6";

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Chính sách quyền riêng tư"
      mark="riêng tư"
      meta={`Có hiệu lực từ ${PRIVACY_EFFECTIVE}. NiStudy là dự án cá nhân, miễn phí, không quảng cáo.`}
    >
      <LegalSection id="ai" title="Ai vận hành">
        <p>
          NiStudy là dự án cá nhân học tiếng Nhật cho người Việt, do một cá nhân vận hành, không phải công ty. Mọi câu hỏi
          về dữ liệu, bạn gửi qua <ContactLink />.
        </p>
      </LegalSection>

      <LegalSection id="thu-thap" title="Dữ liệu chúng tôi thu thập">
        <ul className={ul}>
          <li>
            Tài khoản: email và mật khẩu khi đăng ký bằng email. Mật khẩu do dịch vụ đăng nhập Supabase Auth giữ ở dạng
            băm, NiStudy không đọc được mật khẩu gốc.
          </li>
          <li>
            Đăng nhập bằng Google: NiStudy chỉ yêu cầu quyền cơ bản (openid, email, profile). Dịch vụ đăng nhập nhận email
            và có thể kèm tên, ảnh đại diện từ Google. NiStudy chỉ dùng email để nhận ra tài khoản; tên và ảnh không được
            hiển thị hay dùng trong ứng dụng.
          </li>
          <li>Hồ sơ học: cấp độ (N5/N4), đã biết kana hay chưa, số thẻ mới mỗi ngày, giới hạn ôn mỗi ngày, ngày thi.</li>
          <li>
            Tiến độ học: các lượt ôn thẻ và lịch ôn tiếp theo, kết quả trắc nghiệm, bài đọc và bài nghe, để tính điểm kinh
            nghiệm, chuỗi ngày học và hàng thẻ đến hạn.
          </li>
          <li>
            Thống kê lượt xem trang qua Vercel Web Analytics: không dùng cookie, không ghi vào bộ nhớ trình duyệt. Mỗi lượt
            xem gồm thời điểm, đường dẫn trang (đã bỏ phần sau dấu ? và #), trang dẫn tới, vị trí ước tính (quốc gia, vùng,
            thành phố), loại thiết bị, trình duyệt và hệ điều hành. Không gắn với tài khoản; để đếm số người xem, Vercel
            dùng mã băm tạo từ yêu cầu truy cập và hủy sau 24 giờ.
          </li>
        </ul>
        <p>Chúng tôi không thu thập số điện thoại, địa chỉ, dữ liệu thanh toán hay vị trí chính xác (GPS) của bạn.</p>
      </LegalSection>

      <LegalSection id="tren-thiet-bi" title="Dữ liệu chỉ nằm trên thiết bị của bạn">
        <ul className={ul}>
          <li>
            Bản ghi âm ở phần Nói chỉ lưu trong trình duyệt của bạn (IndexedDB), không gửi lên máy chủ. Micro chỉ được xin
            khi bạn bấm ghi.
          </li>
          <li>Tiến độ các bài kaiwa, dấu đã luyện nói và dấu kỹ năng đã luyện trong ngày lưu trong bộ nhớ trình duyệt (localStorage).</li>
          <li>
            Bài thi thử đang làm, lịch sử thi thử và dấu đã qua Khởi đầu lưu trong bộ nhớ trình duyệt (localStorage); đăng xuất
            hoặc xóa tài khoản sẽ xóa.
          </li>
          <li>
            Các câu bạn trả lời sai (trắc nghiệm, luyện tập ngữ pháp, thi thử) được giữ trong bộ nhớ trình duyệt (localStorage) để ôn
            lại; đăng xuất hoặc xóa tài khoản sẽ xóa.
          </li>
          <li>
            Kỷ lục trò Luyện từ và các mốc chuỗi ngày đã ăn mừng lưu trong bộ nhớ trình duyệt (localStorage); đăng xuất hoặc xóa
            tài khoản sẽ xóa.
          </li>
          <li>
            Danh sách từ và kanji bạn đã lưu (bấm ★ khi ôn thẻ) nằm trong bộ nhớ trình duyệt (localStorage) của thiết bị, theo tài
            khoản; đăng xuất hoặc xóa tài khoản sẽ xóa.
          </li>
          <li>
            Lượt ôn chưa gửi và phiên ôn đang dở cũng lưu cục bộ để ứng dụng dùng được khi mất mạng.
          </li>
          <li>
            Vài tùy chọn hiển thị (như tự phát âm, hiện furigana, chế độ trắc nghiệm) là cài đặt của thiết bị, không gắn
            với tài khoản, nên vẫn giữ sau khi đăng xuất.
          </li>
          <li>
            Email bạn vừa dùng để đăng ký hoặc đăng nhập được giữ tạm trong tab (sessionStorage) để điền sẵn ô gửi lại email
            xác nhận; đóng tab là mất.
          </li>
          <li>
            Trình duyệt lưu sẵn các tệp giao diện của ứng dụng (service worker và bộ nhớ đệm) để mở được khi mất mạng. Các
            tệp này không chứa dữ liệu cá nhân.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="muc-dich" title="Mục đích sử dụng">
        <p>
          Dữ liệu chỉ dùng để cho bạn đăng nhập, lưu hồ sơ và tiến độ, lên lịch ôn tập. Chúng tôi không bán hay cho thuê
          dữ liệu, không quảng cáo, không dùng công cụ theo dõi; thống kê lượt xem chỉ để biết trang nào được dùng và cải thiện
          app.
        </p>
      </LegalSection>

      <LegalSection id="luu-tru" title="Nơi lưu trữ và bên xử lý">
        <ul className={ul}>
          <li>Supabase (đám mây, máy chủ tại Singapore): tài khoản, hồ sơ và tiến độ học.</li>
          <li>Vercel: lưu trang web, chạy phần máy chủ của ứng dụng và thống kê lượt xem trang.</li>
          <li>Google: chỉ khi bạn chọn đăng nhập bằng Google.</li>
        </ul>
        <p>
          Dữ liệu cá nhân được bảo vệ bằng quyền truy cập theo từng tài khoản: bạn chỉ đọc và ghi được dữ liệu của chính
          mình.
        </p>
      </LegalSection>

      <LegalSection id="cookie" title="Cookie">
        <p>
          NiStudy chỉ dùng cookie phiên đăng nhập cần thiết để giữ bạn đăng nhập. Cookie này có hạn tối đa 400 ngày và bị
          xóa khi bạn đăng xuất. Không có cookie quảng cáo hay theo dõi.
        </p>
      </LegalSection>

      <LegalSection id="quyen" title="Quyền của bạn và cách xóa dữ liệu">
        <ul className={ul}>
          <li>
            Xóa tài khoản: vào Cài đặt, chọn xóa tài khoản (tài khoản email nhập lại mật khẩu; tài khoản đăng nhập bằng Google gõ XÓA và đăng nhập lại nếu phiên đã quá 10 phút). Thao tác này xóa tài khoản đăng nhập
            cùng hồ sơ và toàn bộ dữ liệu học của bạn ở máy chủ, không khôi phục được.
          </li>
          <li>
            Dữ liệu trên thiết bị: đăng xuất hoặc xóa tài khoản sẽ xóa dữ liệu cục bộ gắn với tài khoản, gồm bản ghi âm,
            tiến độ kaiwa và thi thử. Tùy chọn hiển thị của thiết bị được giữ. Cài đặt cũng có nút xóa mọi bản ghi âm.
          </li>
          <li>
            Nếu bạn đăng nhập bằng Google và muốn thu hồi quyền, vào trang quản lý tài khoản Google, mục kết nối của bên
            thứ ba.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="noi-dung" title="Nguồn nội dung học">
        <p>
          Từ vựng, kanji, hình ảnh và video dùng giấy phép mở của bên thứ ba. Chi tiết ở trang{" "}
          <Link className="underline underline-offset-4" href="/nguon-du-lieu">
            Nguồn dữ liệu
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection id="thay-doi" title="Thay đổi chính sách">
        <p>
          Khi chính sách đổi, chúng tôi cập nhật trang này và ngày hiệu lực ở đầu trang. Trẻ em dưới 13 tuổi nên dùng dưới
          sự hướng dẫn của người lớn.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
