import { Notice } from "@/ui/Notice";

/** Báo lượt ôn bị máy chủ từ chối (thường do giờ trên máy lệch); không hiện khi không có. */
export function RejectedNotice({
  count,
  onDismiss,
  className,
}: {
  count: number;
  onDismiss?: () => void;
  className?: string;
}) {
  if (count <= 0) return null;
  return (
    <Notice tone="error" role="alert" className={className}>
      <span data-testid="rejected-notice">{`${count} lượt ôn không lưu được. Kiểm tra giờ trên máy rồi thử lại.`}</span>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          className="mt-1 ml-3 inline-flex min-h-11 items-center underline underline-offset-4"
        >
          Đã hiểu
        </button>
      ) : null}
    </Notice>
  );
}
