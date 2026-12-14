/**
 * Hàng chờ ghi theo từng khóa: mỗi khóa chỉ có một lượt gửi đang bay; giá trị mới đến khi lượt trước chưa xong
 * thì chỉ giữ giá trị mới nhất và gửi sau khi lượt trước kết thúc (tránh PATCH song song về sai thứ tự).
 */
export function createSerialSaver<K extends string, V>(
  send: (key: K, value: V) => Promise<boolean>,
  onState: (key: K, state: "saving" | "saved" | "failed", value: V) => void,
) {
  const pending = new Map<K, V>();
  const latest = new Map<K, V>();
  const busy = new Set<K>();

  async function save(key: K, value: V): Promise<void> {
    latest.set(key, value);
    pending.set(key, value);
    onState(key, "saving", value);
    if (busy.has(key)) return;
    busy.add(key);
    try {
      while (pending.has(key)) {
        const v = pending.get(key) as V;
        pending.delete(key);
        const ok = await send(key, v);
        // Còn giá trị mới hơn đang chờ thì kết quả của lượt này không còn quan trọng.
        if (!pending.has(key)) onState(key, ok ? "saved" : "failed", v);
      }
    } finally {
      busy.delete(key);
    }
  }

  /** Gửi lại giá trị mới nhất đã yêu cầu (không phải giá trị của lượt lỗi cũ). */
  const retry = (key: K) => {
    if (latest.has(key)) void save(key, latest.get(key) as V);
  };
  return { save, retry };
}
