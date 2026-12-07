import type { Metadata } from "next";
import Link from "next/link";
import { ContactLink, LEGAL_EFFECTIVE, LegalPage, LegalSection } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Điều khoản sử dụng",
  description: "Điều khoản khi dùng NiStudy, ứng dụng học tiếng Nhật miễn phí cho người Việt.",
};

const ul = "list-disc space-y-2 pl-6";

export default function TermsPage() {
  return (
    <LegalPage
      title="Điều khoản sử dụng"
      mark="điều khoản"
      meta={`Có hiệu lực từ ${LEGAL_EFFECTIVE}. Khi dùng NiStudy, bạn đồng ý với các điều khoản dưới đây.`}
    >
      <LegalSection id="muc-dich" title="Mục đích">
        <p>
          NiStudy là ứng dụng học tiếng Nhật miễn phí, dùng cho mục đích học tập cá nhân. Dự án do một cá nhân vận hành và
          không thu phí.
        </p>
      </LegalSection>

      <LegalSection id="tai-khoan" title="Tài khoản">
        <ul className={ul}>
          <li>Bạn chịu trách nhiệm giữ kín mật khẩu và các hoạt động trên tài khoản của mình.</li>
          <li>Hãy cung cấp email thật để có thể khôi phục tài khoản.</li>
          <li>Bạn có thể xóa tài khoản bất cứ lúc nào trong Cài đặt.</li>
        </ul>
      </LegalSection>

      <LegalSection id="su-dung" title="Cách sử dụng">
        <p>Bạn đồng ý không:</p>
        <ul className={ul}>
          <li>tấn công, làm quá tải hoặc cố truy cập trái phép vào dịch vụ và dữ liệu của người khác;</li>
          <li>dùng công cụ tự động để thu thập hàng loạt nội dung hoặc tạo tài khoản hàng loạt;</li>
          <li>dùng dịch vụ cho mục đích vi phạm pháp luật.</li>
        </ul>
        <p>Chúng tôi có thể khóa tài khoản vi phạm để bảo vệ dịch vụ và người dùng khác.</p>
      </LegalSection>

      <LegalSection id="noi-dung" title="Nội dung học">
        <ul className={ul}>
          <li>
            Nội dung do dự án tự biên soạn và rà soát, chưa có người bản ngữ soát. Nghĩa tiếng Việt, ngữ pháp, bài đọc, bài nghe và kịch bản kaiwa có
            thể còn sai sót; chúng tôi không bảo đảm đúng tuyệt đối. Nếu thấy lỗi, bạn báo qua <ContactLink />.
          </li>
          <li>
            NiStudy không có liên kết chính thức với kỳ thi JLPT hay đơn vị tổ chức thi. Danh sách theo cấp N5, N4 là danh
            sách không chính thức, câu hỏi luyện tập do dự án tự soạn, không bảo đảm kết quả thi.
          </li>
          <li>
            Nội dung và hình ảnh của bên thứ ba theo giấy phép riêng, xem{" "}
            <Link className="underline underline-offset-4" href="/nguon-du-lieu">
              Nguồn dữ liệu
            </Link>
            .
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="rieng-tu" title="Quyền riêng tư">
        <p>
          Cách chúng tôi xử lý dữ liệu của bạn được nêu trong{" "}
          <Link className="underline underline-offset-4" href="/chinh-sach-rieng-tu">
            Chính sách quyền riêng tư
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection id="trach-nhiem" title="Giới hạn trách nhiệm">
        <p>
          Dịch vụ được cung cấp nguyên trạng, miễn phí, không cam kết hoạt động liên tục hay không lỗi. Trong phạm vi pháp
          luật cho phép, người vận hành không chịu trách nhiệm về thiệt hại phát sinh từ việc dùng hoặc không dùng được
          dịch vụ. Hãy tự sao lưu những gì bạn cần giữ.
        </p>
      </LegalSection>

      <LegalSection id="thay-doi" title="Thay đổi và liên hệ">
        <p>
          Chúng tôi có thể cập nhật điều khoản hoặc ngừng dịch vụ; điều khoản mới đăng tại trang này kèm ngày hiệu lực. Tiếp
          tục dùng sau khi đổi nghĩa là bạn chấp nhận bản mới. Liên hệ qua <ContactLink />.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
