# Cải tiến prompt caching: nên sửa 9router hay goclaw?

- Thời điểm research: 2026-12-09 21:45 (Asia/Saigon).
- Phạm vi: 9router local 0.6.96 (master, đã có patch cache reporting), goclaw local (Go, nhánh đang dùng), ZCode `zai-org/ZCode` main, `can1357/oh-my-pi` main, `deepseek-ai/deepseek-harness` master, tài liệu OpenAI/Anthropic đang hiện hành.
- Câu hỏi: muốn cache hit tốt hơn thì nên đầu tư vào 9router hay goclaw, và học gì từ ZCode, oh-my-pi, deepseek harness?

## TL;DR

Không phải chọn một. **9router sở hữu phần đo, chuẩn hóa usage và định tuyến; goclaw sở hữu phần byte của prompt, tool schema và compaction.** Cache hit rate được quyết định chủ yếu bởi goclaw, nhưng nếu 9router không báo đúng thì không ai đo được. Patch vừa rồi vá đúng lỗ hổng đo của 9router; khoản đầu tư tiếp theo nên dồn vào goclaw, kèm hai việc nhỏ ở 9router: giữ `prompt_cache_key` khi dịch format và sticky session khi chọn account.

Nếu buộc phải chọn một nơi để cải tiến hit rate: **goclaw**. Nếu chọn một nơi để cải tiến khả năng quan sát và độ ổn định khi có nhiều account/combo: **9router**.

## 1. Cache đang nói tới là gì

Đây là **provider-side prefix cache** (KV cache), không phải response cache của gateway. Provider lưu trạng thái KV của một prefix đã thấy; request sau chỉ được hưởng cache nếu prefix byte-identical với lần trước, tính từ đầu request đến breakpoint. Đổi một byte ở tool schema, thứ tự tool, hay chèn một đoạn dynamic trước phần stable là mất cache từ điểm đó.

Các ràng buộc chính thức đáng nhớ:

- OpenAI: cache bật mặc định; prefix tối thiểu 1.024 token với GPT-5.6 trở lên, các model cũ tùy cấu hình; Chat Completions báo `cached_tokens` trong `prompt_tokens_details`, còn Responses API báo trong `input_tokens_details.cached_tokens`; cache nằm trên từng máy nên routing quan trọng. Với model trước GPT-5.6, `prompt_cache_key` ổn định giúp gom request cùng prefix về cùng cache; OpenAI dẫn một khách coding cải thiện hit rate từ 60% lên 87%. Với GPT-5.6+, key chủ yếu để tách cache accounting, không còn bắt buộc cho routing.
- Anthropic: thứ tự render là `tools` → `system` → `messages`; `cache_control` đặt ở block cuối muốn cache; TTL mặc định 5 phút, có 1 giờ; minimum 512/1.024/2.048/4.096 token tùy model. Sửa tool definition làm mất toàn bộ cache; sửa system làm mất system + messages.
- Hệ quả: mọi thiết kế đúng đều quy về **prefix ổn định, tool schema ổn định, history append-only, breakpoint đặt sau phần stable**. Mọi thiết kế sai đều quy về **cửa sổ trượt hoặc reorder làm byte đầu tiên đổi mỗi turn**.

## 2. Ba harness tham chiếu đang làm gì

### ZCode: cache stability là thuộc tính khai báo, không phải may mắn

ZCode từng có lỗi rất đúng chủ đề này. Issue #743 ghi lại một session 268 message dùng cửa sổ tail cố định 64 message; `messages[0]` đổi mỗi turn, `messageOffset` tăng 2-3 mỗi turn, và 26 request liên tiếp có **0 cache read**. Với 60k token mỗi turn, họ tính khoảng 3 triệu token phải trả full price cho một session 200 message. Cách sửa đề xuất không phải thu nhỏ cửa sổ, mà là giữ prefix cố định và chỉ gửi delta, hoặc compact theo epoch thay vì trượt từng turn.

Thiết kế hiện tại của ZCode phản ánh đúng bài học đó:

- Mỗi `ContextSection` có `injectionTarget` (`system` hoặc `meta_user`) và `cacheHint` (`stable` hoặc `dynamic`).
- `build()` sắp theo thứ tự system stable → system dynamic → meta_user stable → meta_user dynamic.
- Ba system message, mỗi message gắn `cacheControl: ephemeral`; dynamic system block có biên trái cố định để mọi provider thấy cùng shape.
- `git status` bị cắt theo ký tự để tránh prompt shape drift.
- Prefix được đếm riêng để rebuild/compact/rollback không lẫn với phần hội thoại.

Bài học cho goclaw: đừng để cache stability phụ thuộc vào việc “chắc là system prompt không đổi”. Hãy khai báo từng section là stable/dynamic, sắp theo độ ổn định, và biến việc thêm section thành một thay đổi có ý thức.

### oh-my-pi: compaction phải biết cache đang nóng hay nguội

oh-my-pi coi compaction là một entry hạng nhất trong session, có `firstKeptEntryId` và summary được tái dựng khi build LLM input. Điểm đáng học là **cache-aware maintenance**:

- Compaction/prune chỉ chạy khi suffix sau candidate đủ nhỏ, hoặc session đã idle đủ lâu để provider cache nguội; như vậy không phá prefix đang còn hạn.
- Với Anthropic cache 1 giờ, họ có cache warmer chạy trước điểm refresh khoảng 5 giây, `min(90% TTL, TTL - 10s)` sau request/warm hit gần nhất (khoảng 54 phút), để request summary vẫn đọc được prefix đã cache.
- Cache 5 phút không điều khiển timer vì quá ngắn.
- Họ đặt `cache_control` lên các block cuối của message khi cần, và dùng `resolvePromptCacheLookback` để biết provider còn nhìn thấy breakpoint cũ hay không.

Bài học cho goclaw: goclaw đã có cache-TTL gate cho prune, nhưng chỉ bật khi provider được đánh dấu `CacheControl`. Với 9router, cờ này đang `false`, nên toàn bộ cơ chế cache-aware bị tắt. Đây là khoảng trống lớn hơn việc tinh chỉnh thuật toán.

### deepseek harness: prefix stability là hệ quả của request tái dựng được

dsh ghi mọi thứ model thấy vào một session log append-only, rồi dựng lại request từ log. Compaction chỉ ẩn entry bị thay thế, không xóa lịch sử. `EpochHeader` giữ tool schema và call config; đổi header được xem là thay đổi có thể làm cache read tụt. Tài liệu của họ nói thẳng: trước đây request pipeline không bảo đảm prefix stability vì bỏ sót model, system prompt, tool schema và cho phép rewrite tùy ý; sau khi chuyển sang log append-only, prefix stability trở thành hệ quả tự nhiên. Họ còn dùng cache-read tokens sau request đầu tiên như một điều kiện e2e cho “with-key” mode.

Bài học cho cả hai: muốn biết prefix có ổn định không, đừng chỉ nhìn code; hãy log hash của system/tools/history và đối chiếu cache-read theo từng bước. dsh biến điều đó thành tiêu chí kiểm thử.

### Mẫu chung

| Cơ chế | ZCode | oh-my-pi | dsh |
|---|---|---|---|
| Prefix ổn định | `cacheHint` + thứ tự stable/dynamic | giữ prefix, compaction có kiểm soát | log append-only, request tái dựng |
| Tool schema | tách khỏi dynamic sections | tool protection, cache_control | `EpochHeader`, đổi schema là header change |
| Compaction | epoch, không trượt từng turn | cache-aware, TTL warmer | ẩn entry, không xóa log |
| Đo lường | prefix riêng để rebuild | cache read/write, cache warmer | cache-read token là tín hiệu production |
| Bài học | khai báo stable/dynamic | đừng phá cache đang nóng | đảm bảo request tái dựng được |

## 3. 9router đang có gì và thiếu gì

### Đã có

- Codex `forceStream: true`; client non-streaming vẫn được phục vụ bằng SSE→JSON. Patch vừa rồi sửa đúng chỗ converter bỏ `input_tokens_details` và handler không chuẩn hóa cache.
- Inject `prompt_cache_key` cho Codex từ `_currentSessionId` (`open-sse/executors/codex.js:546,603-605`). Thứ tự resolve session: header/body của client → hash 50 ký tự đầu của assistant text → workspaceId → connection (`open-sse/utils/sessionManager.js`).
- Giữ system prompt trong `body.input` dưới role `developer` để không rơi khỏi cacheable prefix (`convertSystemToDeveloperRole`).
- Combo “smart” có session-sticky model (`getStickyComboModel`) và setting `sessionSticky`; nhưng chỉ áp dụng cho strategy `smart`.
- `requestDetails` và usage stats đã có đủ trường để hiển thị cache một khi usage được chuẩn hóa.

### Thiếu hoặc rủi ro

1. **`prompt_cache_key` bị xóa khi dịch Responses → Chat.** `open-sse/translator/request/openai-responses.js:244` và `open-sse/translator/formats/responsesApi.js:238` xóa key; test `tests/unit/responses-prompt-cache-key-3216.test.js:29-43` đang khẳng định hành vi xóa này. Nếu client gửi một key ổn định mà upstream là Chat Completions, key biến mất và cache dễ bị chia thành nhiều nhóm. Đây là thay đổi contract, cần làm theo kiểu provider-aware: giữ cho provider hỗ trợ, chỉ strip cho provider đã biết là không nhận (ví dụ NVIDIA).
2. **Chọn account không theo session.** `src/sse/handlers/chat.js:375` gọi `getProviderCredentials(provider, excludeConnectionIds, model, { requestedModel })` mà không truyền session; `src/sse/services/auth.js:211` dùng `consecutiveUseCount`/`lastUsedAt` toàn cục cho round-robin. Hai conversation chạy song song có thể đẩy nhau sang account khác, làm cache read về 0. Đây đúng là nội dung issue #4297 của upstream.
3. **Combo fallback/round-robin chưa session-sticky.** `sessionSticky` hiện chỉ có tác dụng trong nhánh `smart`; các strategy còn lại vẫn xoay theo counter. Với combo nhiều model/account, một session có thể đổi đích giữa các turn.
4. **Fallback key có thể trôi.** Khi client không gửi session/key, 9router dùng hash 50 ký tự assistant text; turn toàn tool call hoặc assistant text đổi có thể tạo key mới. Trong nhánh combo, `resolveSessionIdentity({ headers, body })` không có `connectionId` có thể rơi xuống `deriveSessionId(undefined)`, tức random mỗi lần.
5. **Chỉ Codex/Grok được inject key.** Các upstream OpenAI-compatible khác dựa vào body passthrough; nếu client không gửi key thì không có key.

### Nên làm ở 9router

- P2: giữ `prompt_cache_key` qua translation khi provider hỗ trợ; thêm test provider-aware thay vì xóa vô điều kiện.
- P2: truyền session vào `getProviderCredentials`; thêm strategy `session-sticky` dùng consistent hash trên `sessionId` (ổn định khi account set không đổi), failover chỉ khi account lỗi.
- P2: mở rộng session-sticky cho fallback/round-robin combo, không chỉ smart.
- P3: log key changes và cache-read ratio theo session/provider; đây là tín hiệu để phát hiện prefix drift.
- Không nên: thêm response cache/semantic cache cho traffic agent. Nó không giải quyết KV cache và tạo rủi ro trả lời cũ.

## 4. goclaw đang có gì và thiếu gì

### Đã có

- `CacheBoundaryMarker` tách stable/dynamic trong system prompt (`internal/agent/systemprompt.go:89-91,517-523`). Với Anthropic, prompt được tách thành 2 block: stable có `cache_control`, dynamic không (`internal/providers/anthropic_request.go:14-30`); tool cuối cũng được gắn cache_control (`:215-218`).
- `defaultPromptCacheKey(tenantID, agentID, providerName, sessionKey)` sinh key `goclaw/<sha256>` ổn định; có test khẳng định cùng session cho cùng key, khác session cho khác key (`internal/agent/loop_pipeline_callbacks.go:1117-1145`).
- Prune có cache-TTL gate: mode `cache-ttl` mặc định 5 phút; nếu cache còn nóng và history dưới budget thì không prune; nếu vượt hard budget thì bỏ soft prune, đi thẳng compaction (`internal/pipeline/prune_stage.go:92-125`).
- Tool names trong system prompt và registry được sort; Anthropic/DashScope có cache_control cho tool prefix.

### Thiếu hoặc rủi ro

1. **Provider OpenAI-compatible bị đánh dấu không có cache.** `OpenAIProvider.Capabilities()` trả `CacheControl: false` (`internal/providers/openai_config.go:188`). Vì 9router đi qua provider OpenAI-compatible, cache-TTL gate và các hành vi cache-aware bị tắt.
2. **`CacheMiddleware` chỉ inject cho OpenAI native.** `internal/providers/middleware_cache.go:1-25` kiểm tra `isOpenAINativeEndpoint(cfg.APIBase)`; endpoint proxy như 9router bị bỏ qua, nên `prompt_cache_key` và `prompt_cache_retention` không được gửi.
3. **`supportsPromptCacheParams` chỉ bật cho Codex/ChatGPT OAuth.** `setDefaultPromptCacheOptions` không chạy cho provider AI/ML API hay 9router. goclaw có key ổn định nhưng không dùng ở đúng đường này.
4. **Stable/dynamic split mới chỉ thực sự có hiệu lực ở Anthropic.** Với OpenAI-compatible, system prompt có thể vẫn là một block; nếu dynamic content chen trước stable content hoặc tool schema đổi, prefix mất cache. Cần đảm bảo thứ tự tools → system stable → system dynamic → messages và breakpoint sau phần stable.
5. **Tool schema chưa deterministic hoàn toàn.** `TelegramManagerTool.Parameters()` range map để tạo enum `action` (`internal/tools/telegram_manager.go:39-43`), nên thứ tự enum đổi giữa các request nếu tool được bật. Đây là lỗi nhỏ nhưng đúng loại lỗi phá cache: một byte trong tool schema đổi là mất toàn bộ cache.
6. **Chưa có phép đo prefix hash theo turn.** goclaw có usage/cache read nhưng chưa thấy một kiểm tra kiểu dsh: hash system + tools + history, so sánh giữa các turn, và cảnh báo khi hash đổi ngoài phần append.

### Nên làm ở goclaw

- P1: đánh dấu endpoint 9router/Codex-compatible là cache-capable (`CacheControl: true`, có thể theo provider config), để bật cache-TTL prune và các đường cache-aware.
- P1: inject `defaultPromptCacheKey` cho proxy endpoint, hoặc gửi `x-session-id`/`prompt_cache_key` ổn định. Key nên theo tenant + agent + session, không theo turn.
- P1: áp dụng stable/dynamic split cho OpenAI-compatible: tools stable trước, system stable, system dynamic, rồi messages; đặt breakpoint sau block stable nếu provider hỗ trợ.
- P1: làm tool schema deterministic: sort enum, sort MCP tools, freeze toolset trong session; tránh thêm/bớt tool giữa session.
- P2: mở rộng cache-aware compaction: compact theo epoch, giữ prefix + summary, không prune khi cache còn nóng; dùng TTL provider thay vì 5 phút cố định.
- P2: log hash prefix và cache-read ratio theo turn; coi đây là acceptance criteria, không chỉ là metric dashboard.

## 5. So sánh nơi cải tiến

| Lớp | 9router | goclaw | Nơi có leverage lớn hơn |
|---|---|---|---|
| Byte của prompt (system/tools/history) | Không kiểm soát nội dung | Kiểm soát hoàn toàn | goclaw |
| Cache key | Inject cho Codex; xóa khi dịch; fallback hash | Có key ổn định nhưng không gửi qua proxy | goclaw trước, 9router sau |
| Chọn account/model | Sở hữu connection/combo | Không kiểm soát | 9router |
| Chuẩn hóa usage | Sở hữu SSE/JSON, provider shape | Chỉ nhận kết quả | 9router |
| Compaction | Không có | Sở hữu history/prune | goclaw |
| Đo lường | Có requestDetails/usage | Có span/usage | cả hai, nhưng 9router là nguồn upstream |

Kết luận: **goclaw là nơi tăng hit rate; 9router là nơi bảo đảm số đo đúng và session không bị xoay account.** Đừng đẩy việc dựng prompt/compaction sang 9router; proxy không có ngữ nghĩa hội thoại và sẽ phải đoán. Đừng đẩy việc chuẩn hóa transport sang goclaw; nó không thấy mọi provider.

## 6. Khuyến nghị theo thứ tự

### P0 — đã xong

Sửa 9router để báo đúng cache cho forced SSE→JSON. Nếu không có bước này, mọi cải tiến khác không đo được.

### P1 — goclaw, 80/20 cho hit rate

Trạng thái: **đã implement trong `D:/goclaw`, chưa commit, chưa build lại container**.

1. Bật cache cho endpoint 9router — xong bằng capability mới `PromptCache` (khác `CacheControl`): AIMLAPI với `api_base` tuỳ chỉnh tự bật, mọi provider OpenAI-compatible khác bật qua `settings.prompt_cache` (hoặc `api_base` tuỳ chỉnh ở nhánh mặc định). `CacheMiddleware` inject `prompt_cache_key` khi native hoặc `PromptCache`, chỉ gửi `prompt_cache_retention` cho native.
2. Gửi key ổn định — xong: `supportsPromptCacheParams` trả true cho provider có `PromptCache`, nên `defaultPromptCacheKey(tenant, agent, provider, sessionKey)` được set như nhánh Codex.
3. Sort toàn bộ enum/tool schema — xong phần sort: `CanonicalizeSchemaArrays` sort `enum`/`required` (giữ nguyên thứ tự `anyOf`/`oneOf`), áp trong `buildToolsPayload`; enum Telegram cũng được sort tại nguồn. Phần "freeze toolset trong session" **chưa làm**: đó là thay đổi policy của agent loop (không thêm/bớt tool giữa turn), không phải đường wire, và cần quyết định riêng vì ảnh hưởng hành vi tool.
4. Thứ tự stable trước dynamic — xong: `splitSystemPrefixAtCacheBoundary` tách message system đầu tiên tại `CacheBoundaryMarker` cho provider `PromptCache` không phải native; marker bị xoá khỏi wire.
5. Prune cache-aware — xong: gate `cache-ttl` dùng `caps.CacheControl || caps.PromptCache`.

### P2 — 9router, độ bền và routing

Trạng thái: **đã implement trong repo, chưa commit, chưa deploy** (chi tiết ở `plans/261209-2216-caching-improvements/plan.md`).

1. Provider-aware giữ `prompt_cache_key` qua Responses ↔ Chat — xong: bỏ hai chỗ `delete result.prompt_cache_key` (`translator/request/openai-responses.js`, `translator/formats/responsesApi.js`); NVIDIA vẫn bị strip qua `stripUnsupportedParams`.
2. Session-sticky account selection — xong: `getProviderCredentials(..., { sessionId })`, strategy `session-sticky` hash SHA-256 trên danh sách connection id đã sort; không ghi `lastUsedAt` trên hot path; fallback round-robin khi không có session.
3. Session-sticky cho combo round-robin — xong: `getRotatedModels(..., sessionId, sessionSticky)` chọn index theo hash `${comboName}:${sessionId}`, không chạm counter toàn cục.
4. Log key change + cache-read ratio — xong ở mức log: mỗi dòng `📊 DONE` có thêm `SID <12 ký tự>` cạnh `CACHE ↻N`, nên đọc được cache-read theo session mà không cần đổi schema DB; `AUTH` log thêm account được chọn cho session.

### P3 — đo lại

Chạy lại đúng test chéo cũ: cùng system, 59 tool, cùng key, `stream:true` và `stream:false`. Sau deploy, N1/N2 phải báo 32.000 cached; nếu vẫn 0 thì vấn đề nằm ở upstream hoặc key, không phải dashboard.

## 7. Acceptance criteria

- [ ] Sau deploy 9router, cùng một prefix/key: non-streaming trả `prompt_tokens_details.cached_tokens = 32.000`; `requestDetails` và dashboard khớp.
- [ ] `cached_tokens <= prompt_tokens`; không có double-count (32.169 + 32.000).
- [ ] goclaw gửi cùng một `prompt_cache_key`/session trong 20 turn liên tiếp; log không có key change.
- [ ] Hash của system + tools ổn định giữa các turn; chỉ đổi khi có thay đổi có chủ đích.
- [ ] Tool schema hash ổn định; enum Telegram được sort; MCP toolset không reorder.
- [ ] Cache-read ratio của một session 20 turn (sau turn đầu) đạt mức hợp lý; mục tiêu tối thiểu 70-80% với prompt 32k và ít thay đổi.
- [ ] Không đổi `stream` chỉ để “chữa cache”; stream không phải nguyên nhân.

## 8. Non-goals

- Không xây response cache/semantic cache trong 9router cho traffic agent.
- Không đổi model, pricing, hay hành vi tool.
- Không đưa logic dựng prompt/compaction vào 9router.
- Không sửa bundle npm bằng tay; patch phải nằm trong source và được build.

## 9. Brainstorm contract

- **Outcome:** 9router báo đúng cache cho mọi transport; goclaw giữ prefix/tool schema ổn định và gửi key ổn định; hit rate đo được theo session, không còn số 0 giả.
- **Constraints:** không deploy ngoài phạm vi được duyệt; không phá public API; không đổi `stream` chỉ để chữa cache; ưu tiên giải pháp provider-agnostic; không thêm response cache.
- **Non-goals:** không viết lại agent loop của goclaw; không đưa prompt construction/compaction vào 9router; không đổi model/pricing; không sửa bundle npm bằng tay.
- **Acceptance criteria:** đã liệt kê ở mục 7; quan trọng nhất là N1/N2 báo 32.000 cached sau deploy, key không đổi trong 20 turn, và hash system/tools ổn định.
- **Trade-offs:**

| Hướng | Giả định chính | Gãy đầu tiên khi | Chi phí |
|---|---|---|---|
| Chỉ 9router | Prompt byte và key do client giữ ổn định | goclaw đổi tool order/compaction hoặc không gửi key | Thấp |
| Chỉ goclaw | Một account, 9router báo đúng, không dịch key | Có nhiều account/combo hoặc key bị drop khi translation | Trung bình |
| Shared contract (khuyến nghị) | Cả hai được deploy; provider nhận key | Provider bỏ qua key hoặc một bên chưa lên bản mới | Trung bình-cao, leverage cao nhất |

- **Better approach:** thay vì chọn một repo, khai báo contract ở biên: goclaw gửi `sessionId`/`promptCacheKey` ổn định và đánh dấu endpoint là cache-capable; 9router giữ key, route theo session, chuẩn hóa usage. Bằng chứng: goclaw đã có `defaultPromptCacheKey` nhưng `CacheControl:false` và `CacheMiddleware` bỏ qua proxy; 9router có session resolver nhưng `getProviderCredentials` không nhận session. Đây là hai nửa của cùng một contract, không phải hai giải pháp thay thế.
- **Handoff:** P1 ở goclaw (capability + key + tool determinism) và P2 ở 9router (key preservation + session-sticky) đã được implement trong repo, chưa commit và chưa deploy. Xem `plans/261209-2216-caching-improvements/plan.md` để biết file, test và phần còn lại.

## 10. Nguồn

- 9router local: `open-sse/transformer/streamToJsonConverter.js:30-44`; `open-sse/handlers/chatCore/sseToJsonHandler.js:213-251`; `open-sse/executors/codex.js:546,603-605`; `open-sse/utils/sessionManager.js`; `open-sse/translator/request/openai-responses.js:244`; `src/sse/services/auth.js:211`; `src/sse/handlers/chat.js:375`; `tests/unit/openai-responses-nonstream.test.js:151-242`.
- 9router upstream issue #4297: https://github.com/decolua/9router/issues/4297
- OpenAI prompt caching: https://developers.openai.com/api/docs/guides/prompt-caching
- OpenAI Prompt Caching 201 ( `prompt_cache_key`, 60% → 87%): https://developers.openai.com/cookbook/examples/prompt_caching_201
- OpenAI API reference (`prompt_cache_key`): https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create
- Anthropic prompt caching: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
- Anthropic tool use with prompt caching: https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-use-with-prompt-caching
- ZCode issue #743: https://github.com/zai-org/feedback/issues/743
- ZCode context builder analysis: https://daiw.org/manual/zcode/context-builder
- ZCode source: `apps/zcode-cli/packages/core/src/context/types.ts`, `builder.ts`, `runtime/methods/context.ts` (main).
- oh-my-pi compaction docs: https://github.com/can1357/oh-my-pi/blob/main/docs/compaction.md
- oh-my-pi cache-aware maintenance: https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/session/session-maintenance.ts
- deepseek harness session: https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/core/session/README.md
- deepseek harness reconstructable requests: https://github.com/deepseek-ai/deepseek-harness/blob/master/.agents/notes/implemented/architecture/2026-07-05-reconstructable-requests.md
- goclaw local: `internal/providers/openai_config.go:188`; `internal/providers/middleware_cache.go:1-25`; `internal/agent/loop_pipeline_callbacks.go:1117-1145`; `internal/agent/systemprompt.go:89-91,517-523`; `internal/providers/anthropic_request.go:14-30,215-218`; `internal/pipeline/prune_stage.go:92-125`; `internal/tools/telegram_manager.go:39-43`.

## 11. Câu hỏi chưa giải quyết

- Provider `9r` của goclaw đi tới Codex hay AI/ML API upstream? Điều này quyết định 9router có tự inject key hay chỉ passthrough key của goclaw.
- `prompt_cache_key` trên Responses→Chat có nên giữ cho mọi provider hay chỉ provider đã biết hỗ trợ? Test hiện tại đang khẳng định xóa; cần quyết định contract.
- goclaw có nên gửi `prompt_cache_key` qua body hay `x-session-id` qua header? Header ổn định hơn qua translation, nhưng cần kiểm tra 9router có forward header đó cho mọi executor.
- Cache read thật sau deploy là bao nhiêu? Chưa thể xác nhận nếu không chạy lại test chéo trên server.
- Issue #4297 / PR #5316 đã có trong bản 9router sẽ deploy chưa? Local code hiện chưa có session-sticky ở account selection.

## 11. Trạng thái implement (2026-12-09 23:55)

Đã code xong cả hai phía, **chưa commit, chưa deploy**. Không có thay đổi schema DB.

9router:

- `open-sse/translator/request/openai-responses.js`, `open-sse/translator/formats/responsesApi.js`: giữ `prompt_cache_key`.
- `open-sse/utils/sessionManager.js`: thêm `resolveRoutingSessionId()` — chỉ trả id khi client gửi tín hiệu session hoặc khi hash được 50 ký tự assistant text; không bao giờ sinh id random. Đây cũng là fix cho lỗi `deriveSessionId(undefined)` trong nhánh combo.
- `src/sse/handlers/chat.js`: truyền session vào `getProviderCredentials` và dùng `resolveRoutingSessionId` cho cả combo.
- `src/sse/services/auth.js`: strategy `session-sticky` (hash SHA-256 trên connection id đã sort), không ghi DB trên hot path, fallback round-robin khi thiếu session.
- `open-sse/services/combo.js`: `getRotatedModels(models, comboName, strategy, stickyLimit, sessionId, sessionSticky)`; combo round-robin session-sticky không chạm counter toàn cục.
- `open-sse/handlers/chatCore/requestDetail.js` + 3 handler: dòng `📊 DONE` thêm `SID <12 ký tự>` để đọc cache-read theo session.
- UI: toggle "Session Sticky" ở `profile/page.js`, `providers/[id]/page.js`, `providers/components/ConnectionsCard.js` (per-provider override).

goclaw:

- `internal/providers/capabilities.go`, `openai_config.go`: capability `PromptCache`, option `WithPromptCache`.
- `internal/providers/aimlapi.go`: bật `PromptCache` khi `api_base` tuỳ chỉnh.
- `internal/providers/middleware_cache.go`: inject `prompt_cache_key` cho native hoặc `PromptCache`; `prompt_cache_retention` chỉ native.
- `internal/store/provider_store.go`: `ParsePromptCacheSettings` (`prompt_cache` trong settings JSONB).
- `internal/http/providers.go`: áp settings cho AIMLAPI và nhánh mặc định; nhánh mặc định tự bật khi `api_base` do người dùng đặt.
- `internal/agent/loop_pipeline_callbacks.go`: `supportsPromptCacheParams` nhận mọi provider `PromptCache` → key mặc định theo tenant/agent/session.
- `internal/pipeline/prune_stage.go`: gate `cache-ttl` dùng `CacheControl || PromptCache`.
- `internal/providers/openai_request.go`: `splitSystemPrefixAtCacheBoundary` tách system message tại marker; `CanonicalizeSchemaArrays` sort `enum`/`required`.
- `internal/providers/schema_canonical.go`: canonicalizer (không mutate input).
- `internal/tools/telegram_manager.go`: sort enum tại nguồn.

Kiểm chứng đã chạy:

- 9router: 26/26 test trong 4 file liên quan pass (`auth-session-sticky`, `combo-routing`, `responses-prompt-cache-key-3216`, `openai-responses-nonstream`). Chạy toàn bộ `tests/unit`: 25 file fail, **giống hệt baseline HEAD** (đã stash thay đổi và chạy lại), nên không có regression mới.
- goclaw: `go build ./...` và `go vet` sạch; `go test ./internal/providers` pass; `./internal/pipeline` pass; các test mới cho capability, middleware, split system, canonicalize schema, prune gate đều pass. `./internal/agent` có 7 test fail do đường dẫn Windows — đã xác nhận fail y hệt trên HEAD.

Còn lại: commit/deploy, chạy lại phép đo chéo N1/N2 trên server thật, và quyết định có freeze toolset trong session hay không.
