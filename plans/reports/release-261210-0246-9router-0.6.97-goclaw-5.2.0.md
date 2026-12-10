# Release 9router v0.6.97 + goclaw v5.2.0

- Ngày: 2026-12-10 02:46 (Asia/Saigon)
- Repo: `D:/9router-mod/9router` (master), `D:/goclaw` (dev)
- Phạm vi: phát hành bản mới cho cả hai repo theo workflow riêng của từng bên.

## Kết quả

| Repo | Version | Tag | Trạng thái |
| --- | --- | --- | --- |
| 9router | 0.6.97 | `v0.6.97` | Đã publish: CI, CLI tarball, Docker multi-arch, release notes |
| goclaw | 5.2.0 | `v5.2.0` | Đã publish: binaries, GitHub Release, Docker `:v5.2.0` + `:v5.2.0-full` |

## 9router v0.6.97

Bản release theo đúng SOP trong `CLAUDE.md`: bump `package.json` và `cli/package.json` cùng lúc, thêm entry `CHANGELOG.md`, commit `chore(release): v0.6.97`, tag annotated, push `master` + tag.

Nội dung:

- `fix(usage)` — đường forced SSE → JSON giữ nguyên `usage` và chuẩn hóa một lần, nên `prompt_tokens_details.cached_tokens` tới được client, usage DB và `requestDetails` thay vì báo 0.
- `fix(translator)` — `prompt_cache_key` không còn bị xóa khi dịch Responses ↔ Chat; danh sách strip theo provider vẫn giữ nguyên.
- `feat(routing)` — strategy `session-sticky` chọn account theo hash session trên danh sách connection id đã sort, fallback round-robin khi request không có session; combo round-robin khởi đầu bằng model suy ra từ session, không chạm counter toàn cục.
- `resolveRoutingSessionId()` không bao giờ sinh id random, vá lỗi sticky-model của combo với client không gửi session.
- Log `DONE` có thêm session id cạnh số cache read; dashboard có toggle Session Sticky toàn cục và theo provider.

Kiểm chứng trước khi tag:

- `npm run build` (Next 16.4.6) pass, gồm postbuild standalone assets.
- 26/26 test trong 4 file liên quan pass; chạy toàn bộ `tests/unit` fail đúng 25 file như baseline trước thay đổi.
- `detect_changes` trên cây làm việc: 28 symbol thay đổi, risk high, không có symbol ngoài phạm vi.

Artefact:

- GitHub Release `v0.6.97` với `9router-0.6.97.tgz` và alias `9router.tgz` (17.7 MB), release notes lấy từ `CHANGELOG.md`.
- Docker: `ghcr.io/vibecoder11200/9router:v0.6.97` + `:latest`, `vibecoder11200/9router:v0.6.97` + `:latest` (amd64 + arm64, manifest đã verify, job `trigger-deploy` chạy xong).
- Workflow `deploy.yml` không chạy cho dispatch này (lần chạy cuối là v0.6.22 và fail), nên server **chưa** được deploy tự động.

## goclaw v5.2.0

Fork này không release bằng tag tay: `release-fork.yaml` là workflow dispatch, tự tính tag từ `FORK_BASE` rồi build binary và Docker. Quy trình đã chạy:

1. Commit `feat(providers): keep an automatic prompt cache warm on gateway routes` trên nhánh làm việc, cherry-pick sang `dev` (nhánh release, default branch của fork) để không release từ nhánh cũ.
2. Commit `release: prepare v5.2.0` cập nhật `CHANGELOG.md` và bảng release trong `README.md`.
3. Push `dev`, chạy `gh workflow run release-fork.yaml --ref dev -f FORK_BASE=5.2.0 -f TAG_MODE=plain`.

Trước khi trigger: `go build ./...`, `go build -tags sqliteonly ./...`, `go vet ./...` đều sạch; `internal/providers`, `internal/pipeline`, `internal/store`, `internal/tools` pass; blob đã commit được kiểm gofmt.

Nội dung release (theo `CHANGELOG.md`): capability `PromptCache` tách khỏi `CacheControl`, inject `prompt_cache_key` cho gateway route, setting `prompt_cache`, chia system prompt tại `CacheBoundaryMarker`, canonicalize `enum`/`required` của tool schema, gate prune hiểu cả hai cơ chế cache; kèm các fix sẵn có trên `dev` (pairing, tenant membership, skills pip name, provider error log, compose registry).

Artefact: tag `v5.2.0` trỏ `cff947ec` (commit release prep), GitHub Release với 5 binary (linux/darwin amd64+arm64, windows amd64) và `CHECKSUMS.sha256`. Docker multi-arch đã push xong: `ghcr.io/qkhalk/goclaw:v5.2.0` (`sha256:f9d5bd81…`) và `ghcr.io/qkhalk/goclaw:v5.2.0-full` (`sha256:458aa029…`). Workflow run `48389763496` kết thúc success sau khoảng 34 phút.

## Deploy goclaw 5.2.0 lên anserver-dell

Máy `100.94.79.43` (Ubuntu 24.04, Docker 29.10.1) chạy goclaw bằng compose tại `/opt/goclaw` với ba file: `docker-compose.yml`, `docker-compose.postgres.yml`, `docker-compose.redis.yml`. Trước khi deploy, container `goclaw-goclaw-1` báo `v5.1.0 (commit 252ee7f)`; đây là image `goclaw:local-deps` dựng từ `Dockerfile.overlay` — base `ghcr.io/qkhalk/goclaw:v5.1.0` cộng binary tự build trong `deps/goclaw-fixed` và bộ deps Alpine cho skill system (postgresql-client, nmap, nikto, pandoc, testssl.sh, hping3…).

Các bước đã chạy:

1. Backup DB trước mọi thay đổi: `pg_dump -Fc` ra `/opt/goclaw/backups/goclaw-20261210-0958.dump` (4.9 MB). Ledger lúc đó: upstream 99, fork 31, data 72.
2. Giữ đường lui: `docker tag goclaw:local-deps goclaw:local-deps-v5.1.0-rollback`, và sao lưu `Dockerfile.overlay` cũ thành `backups/Dockerfile.overlay.20261210-1009.bak`.
3. Sửa `Dockerfile.overlay`: base `v5.1.0` → `v5.2.0`, bỏ `COPY deps/goclaw-fixed /app/goclaw` vì image chính thức đã chứa đúng binary v5.2.0. Phần cài deps giữ nguyên.
4. `docker pull ghcr.io/qkhalk/goclaw:v5.2.0` (digest `sha256:f9d5bd81…` khớp bản release), build `goclaw:local-deps-v5.2.0` (`dd7851df…`), kiểm binary trong image bằng `goclaw version` → `v5.2.0 (protocol 3)`.
5. Tag image mới thành `goclaw:local-deps`, recreate riêng service goclaw bằng `docker compose … up -d --no-deps goclaw` (postgres và redis không bị đụng).

Kết quả kiểm chứng:

- Container `Up 36 minutes (healthy)`, `RestartCount=0`, healthcheck healthy, `/` và `/health` trả 200 trên `127.0.0.1:18790`.
- `goclaw version` → `goclaw v5.2.0 (protocol 3)`; log gateway báo `version=v5.2.0 protocol=3 tools=68 channels=[telegram]`, các ticker và channel khởi động bình thường.
- Không có migration nào chạy: ledger vẫn 99/31/72, đúng như release note "No schema change".
- Dữ liệu còn nguyên: 2 agent, 1 provider, 7 session.

Đường rollback: `docker tag goclaw:local-deps-v5.1.0-rollback goclaw:local-deps && docker compose … up -d --no-deps goclaw`; nếu cần lùi cả dữ liệu thì `pg_restore` file dump ở trên (chỉ dùng khi thật sự phải lùi, vì container mới không ghi schema).

Lưu ý: repo `/opt/goclaw` vẫn đứng ở `5515ebf4`, không được cập nhật trong lần deploy này. Bản đang chạy lấy từ image GHCR nên không phụ thuộc checkout đó; chỉ khi ai build lại bằng `Dockerfile` (không phải overlay) thì mới ra bản cũ. Log còn hai cảnh báo cấu hình có sẵn từ trước: `security.default_db_password` và `security.cors_open`.

## Việc còn lại

- Deploy 9router lên server `nullbox` (đang chạy 0.6.95) nếu muốn dùng bản mới; pipeline release chỉ publish artefact, không đụng server.
- Đo lại phép thử chéo streaming/non-streaming sau khi deploy để xác nhận `cached_tokens` khớp giữa hai transport.
- Hai hạng mục đã biết là chưa làm: freeze toolset trong session (policy của agent loop) và control `prompt_cache` trên web UI của goclaw.

## Câu hỏi mở

- Có muốn deploy 9router 0.6.97 lên `nullbox` luôn không, và có muốn tôi cập nhật checkout `/opt/goclaw` lên `v5.2.0` để lần build sau không lệch không?
