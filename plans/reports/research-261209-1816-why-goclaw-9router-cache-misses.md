# Vì sao prompt cache gần như bằng 0 khi goclaw dùng 9router

- Cập nhật lần cuối: 2026-12-09 21:42 (Asia/Saigon)
- Phạm vi: 9router v0.6.95 trên máy chủ `nullbox`; goclaw trên máy chủ `anserver-dell`, agent `fox-spirit`, provider `9r` (`provider_type=aimlapi`), model `cx/gpt-6-luna`.

> Đính chính: bản báo cáo lúc 18:16 kết luận 9router 0.6.95 thiếu `forceStream` và phải deploy bản repo master. Kết luận đó **sai**. Bundle 0.6.95 đang chạy có `forceStream:!0` trong transport Codex. Cache thật rất có thể đang chạy; con số 0 trên dashboard là lỗi **chuẩn hóa usage** ở nhánh non-streaming, không phải cache miss.

## Trạng thái fix

Đã sửa trong repo local, **chưa commit và chưa deploy** lên server `nullbox`:

- `open-sse/transformer/streamToJsonConverter.js`: giữ nguyên toàn bộ object `usage` từ `response.completed`, thay vì chỉ copy `input_tokens`/`output_tokens`/`total_tokens`. Đây là lớp bị bỏ sót trong chẩn đoán đầu: `input_tokens_details` bị xóa trước khi handler kịp đọc.
- `open-sse/handlers/chatCore/sseToJsonHandler.js`: dùng `extractUsageFromResponse()` rồi `canonicalizeUsage()` một lần; `prompt_tokens` là tổng cache-inclusive, `cached_tokens` là subset. Không cộng cache lần thứ hai. `requestDetails` lưu `cached_tokens`, client chat nhận `prompt_tokens_details.cached_tokens`.
- `tests/unit/openai-responses-nonstream.test.js`: thêm regression test với SSE `input_tokens: 100`, `input_tokens_details.cached_tokens: 80`; assert `prompt_tokens = 100` (không phải 180), `cached_tokens = 80` ở cả response, usage DB và request detail.

Kết quả chạy test: file `openai-responses-nonstream.test.js` pass 9/9 (trong đó 2 test mới); 46/46 test trong 8 file liên quan pass (`claude-forced-sse-json`, `cached-token-usage`, `openai-responses-usage-*`, `kiro-nonstream-error`, `codex-native-passthrough-thinking`, `streaming-first-byte-signal`). Syntax check `node --check` pass trên cả hai file nguồn.

## Kết luận

9router 0.6.95 có `forceStream: true` cho Codex, nên khi goclaw gửi `stream: false`, 9router vẫn stream upstream và chỉ chuyển SSE thành JSON cho client. Cache tiền tố rất có thể vẫn hoạt động; cần xác nhận thêm bằng log usage để chắc chắn 100%.

Con số `cached_tokens = 0` có hai lớp nguyên nhân. Lớp thứ nhất nằm ở `open-sse/transformer/streamToJsonConverter.js`: khi gặp `response.completed`, converter chỉ copy `input_tokens`, `output_tokens`, `total_tokens` và bỏ toàn bộ `input_tokens_details`, nên cache read biến mất ngay tại biên SSE→JSON. Lớp thứ hai nằm ở `open-sse/handlers/chatCore/sseToJsonHandler.js`: handler đọc `usage.cache_read_input_tokens || usage.cached_tokens`, trong khi Responses API đặt cache ở `usage.input_tokens_details.cached_tokens`. Vì vậy `prompt_tokens_details` không được gắn vào JSON trả cho goclaw, và `requestDetails` cũng lưu 0. Chỉ sửa handler là chưa đủ; phải giữ details ở converter rồi chuẩn hóa một lần.

Bằng chứng mạnh nhất là test chéo cùng một prefix, cùng key, cùng body: streaming hit 32.000 cached; non-streaming báo 0 nhưng thời gian phản hồi tương đương hit. Cùng một body và cùng key mà chỉ đổi cờ `stream` của client, cache không thể vừa hit vừa miss theo cách đó; khác biệt nằm ở đoạn đọc usage.

## Bằng chứng

### 1. Bản 0.6.95 có `forceStream`, không thiếu

Trong bundle của package đang chạy:

- `app/.next-cli-build/server/chunks/2500.js` và `7335.js` có logic `forceStream === true` và transport Codex `forceStream: !0`.
- Source tương ứng trong repo: `open-sse/providers/registry/codex.js:42` — `forceStream: true`.
- `open-sse/handlers/chatCore.js:163-186` dùng `PROVIDERS[provider]?.forceStream`; Codex đi vào nhánh stream bắt buộc.

Vì vậy không cần deploy thêm chỉ để có `forceStream`. Bản local 0.6.96 cũng đã có dòng này từ trước.

### 2. Test chéo streaming và non-streaming

Cùng system prompt, cùng 59 tool, cùng prefix, cùng key `goclaw-crossmode-20261209`:

| Lượt | Client `stream` | Cached client trả về | Thời gian | Ghi chú |
|---|---|---:|---:|---|
| S1 | `true` | 0 | 2.829 ms | cold |
| S2 | `true` | **32.000** | 1.168 ms | hit |
| N1 | `false` | 0 | 1.488 ms | cùng prefix/key |
| N2 | `false` | 0 | 1.661 ms | cùng prefix/key |
| S3 | `true` | **32.000** | 1.432 ms | hit lại |

`requestDetails` của cả 5 lượt ghi `prompt_tokens = 32.169` và provider body `120.773` byte. N1/N2 không hề gửi một body khác; chúng chỉ khác cờ `stream` của client. N1 sau S2 mất 1.488 ms, gần mức hit 1.168–1.432 ms và xa mức cold 2.829 ms. Đây là dấu hiệu upstream đã cache, nhưng JSON trả về không có `prompt_tokens_details`.

### 3. Chỗ đọc usage bị sai

Trong `open-sse/handlers/chatCore/sseToJsonHandler.js`:

```js
const inTokensForLog = (usage.input_tokens || 0)
  + (usage.cache_read_input_tokens || usage.cached_tokens || 0)
  + (usage.cache_creation_input_tokens || 0);

const cacheRead = usage.cache_read_input_tokens || usage.cached_tokens || 0;
const cacheCreate = usage.cache_creation_input_tokens || 0;
const inTokens = (usage.input_tokens || 0) + cacheRead + cacheCreate;
const cacheDetails = (cacheRead > 0 || cacheCreate > 0)
  ? { prompt_tokens_details: { cached_tokens: cacheRead } }
  : {};
```

Usage của Codex Responses có dạng:

```json
{
  "input_tokens": 32169,
  "input_tokens_details": { "cached_tokens": 32000 },
  "output_tokens": 5
}
```

Vì `input_tokens_details.cached_tokens` không được đọc, `cacheRead` thành 0, `prompt_tokens_details` không được tạo, và `requestDetails` chỉ còn `prompt_tokens: 32169`. Đúng với dữ liệu N1/N2.

Nhánh streaming đọc đúng shape này tại `open-sse/handlers/chatCore/requestDetail.js:28-38`, nên S2/S3 hiện 32.000 cached. Đây là lý do chỉ non-streaming mới “mất” cache.

### 4. Vì sao main agent cũng 0

Main agent dùng non-streaming, nên mọi call đều đi qua `sseToJsonHandler`. Dashboard và goclaw spans nhận JSON không có `prompt_tokens_details`, nên ghi 0. Con số 79/79 call tool “0 cache” trong báo cáo trước là **số báo cáo**, không phải bằng chứng upstream miss.

Thời gian thực tế của main agent phù hợp với cache hit: call đầu 128 giây (cold, 112k prompt), hai call sau 5,7 và 4,3 giây trên cùng 112k prompt. Một prompt 112k cold lặp lại không thể nhanh như vậy nếu không có cache; đây là bằng chứng gián tiếp mạnh.

### 5. WebUI không có nút chỉnh stream

Đã rà `src/app/(dashboard)/dashboard/providers/[id]`, `src/app/(dashboard)/dashboard/basic-chat`, `src/app/(dashboard)/dashboard/*` và bảng `settings`:

- Không có setting/provider option nào tên `forceStream` hay `streaming` cho provider.
- `Basic Chat` tự gửi `stream: true`; API client như goclaw tự gửi `stream: false`.
- `settings` chỉ có `id,data`, không có khóa stream.

Vì vậy không có gì để chỉnh trong WebUI. Cờ `stream` do client gửi; 9router không có toggle provider-level. May mắn là không cần chỉnh: cache thật vẫn chạy, chỉ con số hiển thị sai.

## Đã sửa

Hai file nguồn, một file test:

- `open-sse/transformer/streamToJsonConverter.js:30-44`: thay vì copy ba trường tổng, gán `state.usage = { ...usage, input_tokens: ..., output_tokens: ..., total_tokens: ... }`. Toàn bộ `input_tokens_details`, `output_tokens_details`, `cached_tokens`, `cache_read_input_tokens`, `cache_creation_input_tokens` được giữ lại cho handler.
- `open-sse/handlers/chatCore/sseToJsonHandler.js:213-251`: `usage = canonicalizeUsage(extractUsageFromResponse(jsonResponse))`. `prompt_tokens` là tổng cache-inclusive; `cacheRead = usage.cached_tokens`; `recordedUsage` gồm `prompt_tokens_details` để lưu DB và trả client. Không còn `inTokens + cacheRead`, nên không double-count.
- `tests/unit/openai-responses-nonstream.test.js:151-242`: SSE giả lập `input_tokens: 100`, `input_tokens_details.cached_tokens: 80`, `output_tokens: 5`; assert `prompt_tokens = 100` (không phải 180), `prompt_tokens_details.cached_tokens = 80` trong response chat, `saveRequestUsage`, và `saveRequestDetail`; thêm case client Responses để giữ `input_tokens_details`.

Test đã chạy:

```text
tests/unit/openai-responses-nonstream.test.js: 9/9 pass
8 file liên quan: 46/46 pass
node --check cả hai file nguồn: pass
```

Không cần đổi goclaw sang streaming để cache chạy. `stream: false` chỉ kích hoạt nhánh forced SSE→JSON; cache upstream vẫn là prefix cache. Việc đổi sang streaming chỉ là workaround quan sát trước khi có patch, không phải fix gốc.

## Ảnh hưởng và việc cần làm

- Không cần deploy 0.6.96 chỉ vì cache: diff 0.6.95 → 0.6.96 không sửa `sseToJsonHandler`; vấn đề vẫn còn.
- Đã sửa local; cần build/deploy bản có patch. Không sửa tay bundle npm.
- Sau khi deploy, kiểm tra lại cùng test chéo: N1/N2 phải hiện `prompt_tokens_details.cached_tokens = 32.000` và `requestDetails` phải lưu đúng.
- Đo lại main agent sau khi fix để có tỷ lệ cache thật; số 0 hiện tại chỉ là số báo cáo, không dùng được để kết luận.
- P1 nằm ở goclaw: `CacheControl` đang `false` cho provider OpenAI-compatible, `CacheMiddleware` chỉ inject cho OpenAI native, và `supportsPromptCacheParams` chỉ bật cho Codex/ChatGPT OAuth. Vì vậy đường goclaw → 9router hiện không gửi key ổn định và không bật cache-aware prune. Xem report research mới.
- Lỗi tiềm ẩn: `TelegramManagerTool.Parameters()` range một Go map để tạo enum `action`, nên thứ tự enum đổi mỗi request nếu Telegram manager được bật. Chưa phải nguyên nhân hiện tại vì channel không có `telegram_manager`, nhưng nên sort để tránh phá prefix sau này.

## Câu hỏi chưa giải quyết

- Chưa đọc trực tiếp `usage` của upstream cho non-streaming vì traffic 9router → ChatGPT là TLS. Unit test mới đã xác nhận đường báo cáo khi `input_tokens_details.cached_tokens` có mặt, nhưng chưa xác nhận upstream thật trả đúng 32.000 cho N1/N2. Sau khi deploy, cần đối chiếu `requestDetails` và response client.
- Chênh lệch 2.000 token giữa usage streaming (34.169) và `requestDetails` (32.169) cùng gốc với lỗi chuẩn hóa; cần đối chiếu lại sau khi sửa để `prompt_tokens` nhất quán.
- Tỷ lệ cache thật của main agent sau khi fix chưa đo được; số 79/79 hiện tại chỉ là số báo cáo.
- Cần xác nhận bản build nào sẽ được deploy để patch không bị mất khi nâng cấp.

## Nguồn và tham chiếu

- 9router: `open-sse/transformer/streamToJsonConverter.js:30-44`, `open-sse/handlers/chatCore/sseToJsonHandler.js:213-251`, `open-sse/handlers/chatCore/requestDetail.js:24-64`, `tests/unit/openai-responses-nonstream.test.js:151-242`, `open-sse/handlers/chatCore.js:163-186`, `open-sse/providers/registry/codex.js:42`, `open-sse/executors/codex.js:546,603-605`.
- Bundle 0.6.95 trên server: `app/.next-cli-build/server/chunks/2500.js`, `7335.js` (chuỗi `forceStream:!0`).
- goclaw: `internal/providers/openai_config.go:188`, `internal/providers/middleware_cache.go:1-25`, `internal/agent/loop_pipeline_callbacks.go:1117-1145`, `internal/agent/systemprompt.go:89-91,517-523`, `internal/pipeline/prune_stage.go:92-125`, `internal/tools/telegram_manager.go:39-43`.
- Dữ liệu live: bảng `requestDetails` trong `~/.9router/db/data.sqlite`; bảng `spans`, `traces`, `sessions` trong Postgres `goclaw`; body HTTP bắt trên loopback `127.0.0.1:20128`.
- Test chéo: cùng 59 tool, system 110.600 ký tự, `max_tokens=8`, key `goclaw-crossmode-20261209`, 5 lượt S1/S2/N1/N2/S3.

Không có API key, token, email, chat ID hay nội dung prompt thô nào trong báo cáo này.
