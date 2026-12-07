import { EmptyState } from "@/ui/EmptyState";
import { Button } from "@/ui/Button";

/** Trạng thái "hết thẻ" của phiên ôn: tranh sẵn có + hai hành động tiếp theo. */
export function ReviewEmpty() {
  return (
    <main
      id="noi-dung"
      tabIndex={-1}
      className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col justify-center bg-ground px-4 py-6 lg:max-w-[640px] lg:px-0"
    >
      <h1 className="sr-only">Phiên ôn</h1>
      <EmptyState
        scene="on-tap"
        title="Hôm nay không còn thẻ cần ôn."
        body="Bạn đã ôn xong phần của hôm nay. Học thêm bài mới hoặc quay lại vào ngày mai."
        action={
          <div className="flex flex-wrap gap-3">
            <Button href="/hoc">Học bài mới</Button>
            <Button href="/" variant="secondary">
              Về Hôm nay
            </Button>
          </div>
        }
      />
    </main>
  );
}
