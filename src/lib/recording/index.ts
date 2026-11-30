/**
 * API ghi âm cục bộ dùng chung cho /noi và /kaiwa (đặc tả G mục 3). Bản ghi chỉ nằm trong IndexedDB
 * `nihongo` trên máy này, không tải lên đâu cả.
 */
export { MAX_RECORD_MS, RecordError, canRecord, pickMimeType, recordErrorMessage, startRecording } from "./recorder";
export type { ActiveRecording, Clip, RecordErrorKind } from "./recorder";
export { useRecorder, useRecordingUserId } from "./hooks";
export type { RecorderState, UseRecorder, UseRecorderOptions } from "./hooks";
export { recordingKey, userIdOfKey } from "./key";
export type { RecordingSource } from "./key";
export { MAX_RECORDINGS, keysToEvict } from "./limit";
export { clearRecordingsForUser, countRecordings, deleteRecording, getRecording, listRecordedLines, saveRecording } from "./store";
export type { SavedRecording } from "./store";
export { RecordControls } from "@/components/speaking/record-controls";
export type { RecordControlsProps } from "@/components/speaking/record-controls";
