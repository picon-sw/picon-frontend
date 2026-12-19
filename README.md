# PIC:ON Frontend

**취향이 의뢰가 되는 순간**

사진 촬영·보정 전문가의 작품을 탐색하고 AI 의뢰서를 작성하여 원하는 전문가에게 의뢰할 수 있는 모바일 중심 웹 서비스입니다.

[서비스](https://picon.cloud) · [프로젝트 소개 및 실제 화면](https://github.com/picon-sw) · [Backend](https://github.com/picon-sw/picon-backend)

## 주요 사용자 흐름

```mermaid
flowchart LR
    L["카카오 로그인"] --> O["온보딩"]
    O --> H["홈"]
    H --> E["작품 탐색"]
    E --> P["전문가 상세"]
    H --> D["의뢰서 작성"]
    P --> D
    D --> AI["AI 초안 사용"]
    D --> R["전문가 추천·선택"]
    AI --> R
    R --> C["의뢰 등록"]
    D -->|"직접 의뢰"| C
    AI -->|"직접 의뢰"| C
    C --> M["나의 의뢰 확인"]
```

대표 화면은 [Organization](https://github.com/picon-sw) 소개 문서에 모아 관리할 예정입니다.

| 영역          | 주요 기능                                                                   |
| ------------- | --------------------------------------------------------------------------- |
| 로그인·온보딩 | 카카오 로그인, 회원 설정, 관심 분야·사진 분위기 등록, 프로필 이미지 업로드  |
| 홈            | 관심 분야 기반 전문가 추천 3명 요청, 주요 서비스 진입                       |
| 탐색          | 사진 중심 피드, 촬영·보정 탭, 해시태그, 조건 검색, 무한 스크롤              |
| 전문가 상세   | 작가 정보, 포트폴리오, 리뷰, AI 리뷰 요약, 찜 및 직접 의뢰                  |
| 의뢰          | 촬영·보정 입력, 참고 이미지 분석, AI 초안 적용, 추천 전문가 복수 선택, 등록 |
| 콘테스트      | 현재 회차, 분야·정렬별 출품작, 투표·취소                                    |
| 마이페이지    | 관심 분야·사진 취향 수정, 의뢰·리뷰·찜·콘테스트 투표 내역                   |

현재 MVP는 전문가 탐색에서 의뢰 등록·내역 확인까지입니다. 후속 제안·견적·예약·결제 등 일부 화면과 데이터는 시연 또는 준비용이며, 실제 거래 전 과정이 연동된 것은 아닙니다. 전문가용 관리 화면, 일반 프로필 정보 수정, 콘테스트 출품과 출품작 상세 기능도 현재 제공 범위에서 제외됩니다.

`src/api/proposals.ts`와 `editRequests.ts`에는 제안·예약·보정 후속 단계의 임시 데이터와 미연동 작업이 남아 있습니다. `experts.ts`의 시연 데이터와 `explore.ts`의 실제 전문가 조회를 구분합니다. 홈 배너와 콘테스트 홍보 문구에는 고정된 시연 콘텐츠가 포함됩니다. 실제 회차는 콘테스트 탭에서 조회합니다. 출품작 상세와 수상작 경로는 `/contests`로 돌아갑니다.

## 기술 스택

| 영역         | 기술                                                             |
| ------------ | ---------------------------------------------------------------- |
| Language     | TypeScript 6.0.3                                                 |
| UI           | React 19.3.1, CSS Modules                                        |
| Build        | Vite 8.3.5, Node.js 26, npm                                      |
| Routing      | React Router 8.5.1                                               |
| Server State | TanStack React Query 5.105.3                                     |
| HTTP Client  | Axios 1.21.0                                                     |
| Code Quality | ESLint 10.14.0, Prettier 3.9.10, Husky 9.1.7, lint-staged 17.6.0 |
| UI/UX Design | Figma                                                            |
| Deployment   | Docker, Nginx, GitHub Actions, AWS ECR, SSM                      |

버전은 [최종발표 이후 확인한 develop 커밋](https://github.com/picon-sw/picon-frontend/tree/83a61a83660526a1f00969b6d807505544ed7f41)의 lockfile 및 빌드 설정을 기준으로 합니다. 백엔드 계약은 [같은 시점의 서버 코드](https://github.com/picon-sw/picon-backend/tree/9a46150efae8210fc00202a6c0844603b476c71a)와 대조했습니다.

## 프로젝트 구조

```text
src/
├── main.tsx       # 애플리케이션 진입점
├── App.tsx        # 라우트 구성
├── pages/         # 사용자 흐름별 화면
├── components/    # 공통 UI 및 레이아웃
├── hooks/         # 상태·비동기 처리
├── api/           # API 요청 및 일부 시연 데이터
├── constants/     # 상수 및 공통 설정
├── utils/         # 데이터 변환 등 공통 유틸리티
└── assets/        # 이미지·아이콘·디자인 리소스
```

화면과 API 통신을 분리하고, 공통 레이아웃과 상태 처리 기능을 재사용합니다. API 구현을 화면에서 직접 반복하지 않고 `api/`와 `hooks/`를 통해 연동합니다.

### 대표 라우트

| 경로                                         | 역할                           |
| -------------------------------------------- | ------------------------------ |
| `/`                                          | 홈                             |
| `/explore`                                   | 포트폴리오 탐색                |
| `/explore/search`                            | 전문가 검색 입력               |
| `/explore/results`                           | 검색 결과 및 조건 필터         |
| `/explore/photographers/:photographerId`     | 전문가 프로필                  |
| `/oauth/kakao/callback`, `/onboarding/:step` | 인가 코드 처리와 단계별 온보딩 |
| `/requests`                                  | 의뢰 시작 및 내역              |
| `/requests/new/shoot`, `/requests/new/edit`  | 촬영·보정 의뢰 작성            |
| `/requests/new/experts`, `/requests/done`    | 추천 전문가 선택과 등록 결과   |
| `/my/activity/votes`, `/my/taste/edit`       | 내 투표와 취향 수정            |
| `/contests`                                  | 콘테스트 목록·투표             |
| `/my`                                        | 마이페이지                     |
| `/my/activity/requests`                      | 나의 의뢰 내역                 |
| `/my/activity/reviews`                       | 작성한 리뷰                    |
| `/my/activity/liked`                         | 찜한 전문가                    |

라우트 접근 가능 여부와 상세 상태는 `App.tsx` 및 각 화면의 인증·온보딩 정책을 따릅니다.

## 주요 구현 및 기술적 고민

### 1. 인증 상태와 동시 토큰 재발급

로그인이 필요한 여러 API가 동시에 Access Token 만료를 감지할 수 있으므로 인증 처리를 공통 HTTP Client에 모았습니다.

```mermaid
flowchart LR
    A["API 요청"] --> B{"재시도 가능한 401?"}
    B -->|"아니오"| C["응답 처리"]
    B -->|"예"| X{"이미 새 토큰이 있는가?"}
    X -->|"예"| F["새 토큰으로 한 번 재요청"]
    X -->|"아니오"| D["공유된 갱신 Promise"]
    D --> E["Refresh API"]
    E -->|"성공"| F
    E -->|"401"| G["기존 세션만 정리"]
    E -->|"기타 실패"| J["오류 전달"]
```

- Access Token은 프론트엔드 메모리에 보관하고, Refresh Token은 서버의 HttpOnly 쿠키로 전달받습니다.
- 카카오 인가 요청의 `state`만 sessionStorage에 임시 보관해 콜백에서 대조 후 지웁니다. 인가 코드와 리디렉션 주소는 `POST /api/auth/kakao`로 전달합니다.
- 로그인·재발급·로그아웃 요청은 401 재시도 대상에서 제외합니다. 같은 탭의 동시 재발급은 Promise를 공유하고 다른 요청이 이미 토큰을 교체했다면 새 토큰으로 한 번만 재요청합니다.
- 로그인 여부와 온보딩 완료 여부를 구분해 화면 접근을 제어합니다.
- 개발 서버 포트 및 카카오 콜백 설정과 Docker 빌드 시 공개 식별자 전달 방식을 정리하여 로컬·배포 환경 차이를 대응했습니다.

**코드/PR:** `src/api/client.ts`, `authStore.ts`, [#88](https://github.com/picon-sw/picon-frontend/pull/88), [#90](https://github.com/picon-sw/picon-frontend/pull/90), [#92](https://github.com/picon-sw/picon-frontend/pull/92)

### 2. 작품 탐색의 필터 및 무한 스크롤

포트폴리오 중심 피드와 전문가 검색의 목적을 구분하고, 서버에서 제공하는 사진 스타일 ID·지역 코드 등을 활용해 필터를 연결했습니다.

- 촬영·보정 탭과 해시태그를 서버 조회 조건으로 변환합니다.
- 전문가 검색에서는 다중 지역, 가격, 경력 등의 조건 및 정렬 옵션을 연결합니다.
- ExplorePage는 IntersectionObserver로 추가 페이지를 요청합니다. 조건 변경 시 이전 effect의 응답은 무시합니다.
- 다음 페이지 요청에 실패하면 이미 표시한 카드를 유지하고 재시도할 수 있도록 합니다.

#### 사진 스타일 계층과 해시태그

사진 스타일은 대·중·소분류로 관리되며 탐색 해시태그는 ExplorePage의 고정 매핑으로 소분류 ID를 서버에 전달합니다. 예를 들어 프로필은 1101, 졸업사진은 1201입니다. 분류 데이터 변경 시 매핑을 함께 확인해야 합니다. 서버는 해당 소분류 또는 직속 중분류를 등록한 전문가를 매칭합니다.

현재 조회는 이미지 자체의 태그가 아니라 **전문가가 등록한 스타일 기준**이므로, 선택한 스타일과 직접 관련 없는 포트폴리오가 포함될 수 있습니다. 이미지 단위의 스타일 연결은 향후 개선 과제입니다.

탐색 탭의 `#추천`은 스타일 필터를 생략한 분야별 최신순 피드입니다. 홈의 관심 분야 기반 전문가 추천과 다른 기능입니다.

**관련 PR:** [#158](https://github.com/picon-sw/picon-frontend/pull/158), [#160](https://github.com/picon-sw/picon-frontend/pull/160), [#166](https://github.com/picon-sw/picon-frontend/pull/166)

### 3. AI 의뢰서와 직접·복수 전문가 의뢰

AI 초안 생성 결과로 폼을 보조하되, 사용자 입력의 최종 결정권을 유지합니다.

```mermaid
flowchart TD
    A["촬영·보정 의뢰 입력"] --> B["참고 사진 선택"]
    B -->|"선택 사용"| C["업로드 URL 발급 및 S3 PUT"]
    C --> D["AI 초안 API"]
    D --> E["분류 ID와 요청 문구를 화면에 적용"]
    E --> F["검토·수정"]
    A -->|"AI 미사용"| F
    F --> G["추천 API에 조건 전달"]
    G --> H["전문가 선택"]
    H --> I["의뢰 등록 API"]
    F -->|"직접 의뢰 · 전문가 1명 지정"| I
```

- 촬영 분류는 사진 스타일 목록의 부모·자식 관계를 이용해 대·중·소분류로 표시합니다.
- AI가 일부 분류만 반환한 경우 확정된 값까지만 자동 적용하고 사용자가 나머지를 선택할 수 있도록 합니다.
- AI 초안과 최종 등록은 분리되어 사용자가 초안을 수정하거나 AI 없이 직접 작성할 수 있습니다.
- 참고 사진은 선택 항목이며 빈 이미지 키를 불필요하게 제출하지 않습니다.
- 보정 대상 사진의 입력과 추천 전문가 선택 화면에서 돌아온 이후의 폼 상태도 고려합니다.
- 직접 의뢰는 추천 단계를 건너뛰고 전문가 한 명을 지정합니다. 추천 화면에서는 최대 5명을 고를 수 있습니다. 두 경로 모두 `POST /api/requests`를 호출하며 보정 의뢰에는 보정할 원본이 필요합니다.

**코드/PR:** `hooks/useAiFill.ts`, `api/requests.ts`, `RequestShootPage`, `RequestEditPage`, `RequestExpertsPage`, [#149](https://github.com/picon-sw/picon-frontend/pull/149), [#168](https://github.com/picon-sw/picon-frontend/pull/168), [#170](https://github.com/picon-sw/picon-frontend/pull/170), [#173](https://github.com/picon-sw/picon-frontend/pull/173)

추천 점수와 AI 반환 정책의 세부 구현은 [Backend README](https://github.com/picon-sw/picon-backend)를 참고하세요.

### 4. 서버 상태 관리 및 캐시 일관성

TanStack Query를 활용하는 조회 및 상태 갱신 구조에서, 데이터 변경 직후 다른 페이지를 방문해도 사용자에게 오래된 정보가 남는 문제를 고려했습니다.

- 출품작 목록은 화면 상태로 갱신합니다. MyActivityPage의 내 투표 미리보기는 TanStack Query를 쓰고 MyContestVotesPage의 전체 내역은 `fetchAllMyContestVotes`로 별도 조회합니다.
- ContestPage는 성공하거나 `ALREADY_VOTED`·`ENTRY_NOT_FOUND`를 받으면 화면 활성 여부를 확인하기 전에 `MY_CONTEST_VOTES_QUERY_KEY`를 무효화합니다. 비활성 쿼리는 다시 열 때 재조회할 수 있습니다.
- 회원 본인 작품 여부(`isMine`) 및 콘테스트 운영 상태에 따른 투표 UI
- 의뢰·작성한 리뷰·찜 목록 등 회원의 활동 정보를 실제 조회 API와 연결

**관련 PR:** [#200](https://github.com/picon-sw/picon-frontend/pull/200)

### 5. 이미지 전송 및 로딩 UX

이미지 중심 서비스에서 실제 사진이 늦게 표시되면 화면이 멈춘 것처럼 느껴질 수 있습니다.

| 문제                      | 대응                             |
| ------------------------- | -------------------------------- |
| 처음 조회할 때 빈 화면    | 실제 카드 크기에 맞춘 스켈레톤   |
| 다음 페이지 대기          | 기존 카드 유지와 로딩 표시       |
| 이미지 요청량 증가        | 탐색 페이지당 10개 단위로 조회   |
| 빠른 요청의 스피너 깜빡임 | 전체 화면 스피너 지연 표시       |
| 응답 도착 후 화면 밀림    | 실제 카드와 동일한 로딩 레이아웃 |

초기 로딩, 추가 조회, 버튼 처리, 로그인 확인의 상태를 서로 구분했습니다. 스켈레톤은 체감 로딩 경험과 레이아웃 안정성을 위한 대응이며, 그 자체가 이미지 다운로드 속도를 높이는 것은 아닙니다.

페이지 크기 조정과 지연 로딩은 한 번에 처리하는 초기 요청량을 줄이는 방향입니다. 최종 성능 개선율은 동일 조건의 정량 실험으로 확정하지 않았습니다.

**관련 PR:** [#156](https://github.com/picon-sw/picon-frontend/pull/156), [#202](https://github.com/picon-sw/picon-frontend/pull/202)

### 6. 프로필 이미지 업로드 실패 UX

프로필 이미지는 API에서 발급받은 Presigned URL로 업로드하며, 업로드된 이미지의 키를 온보딩 저장 요청에 사용합니다.

- 업로드 실패 시 화면에 실패 상태를 명시합니다.
- 다시 올리기와 사진 없이 계속하기를 분리합니다.
- 재업로드는 새 업로드 URL을 발급받습니다.
- 온보딩 저장 중 이미지가 존재하지 않는 오류가 발생한 경우에도 같은 실패 처리 경로로 안내합니다.

사진 없이 진행하는 것은 사용자가 명시적으로 선택한 경우이며, 실패가 정상 업로드로 오인되지 않도록 구성했습니다.

일반 프로필 정보 수정과 온보딩 프로필 이미지 등록은 서로 다른 기능입니다. 후자는 실제 API에 연결되지만 전자는 현재 MVP에서 제공하지 않습니다.

### 7. 공통 UI와 모바일 사용성

- 홈·탐색·의뢰·콘테스트·마이페이지의 하단 탭과 공통 레이아웃
- Figma 기반 화면 구성 및 일관된 헤더·카드·입력 요소
- 신규 화면 이동과 브라우저 뒤로가기의 스크롤 동작 구분
- 공통 스켈레톤·스피너와 움직임 감소 설정 고려
- 실제 모바일 기기의 입력 및 터치 동작을 고려한 화면 처리

**관련 PR:** [#126](https://github.com/picon-sw/picon-frontend/pull/126), [#156](https://github.com/picon-sw/picon-frontend/pull/156), [#182](https://github.com/picon-sw/picon-frontend/pull/182)

## API 연동 및 검증

연동 과정에서는 API 명세와 실제 구현의 차이를 소스코드로 확인하고, Nullable 필드, Enum, 페이지네이션, 오류 상황을 구분하여 화면을 구현했습니다.

최종보고서 작성 당시 사용자용 서버 API 29개 중 28개의 HTTP Method 및 Endpoint가 프론트엔드 호출 코드와 대응하는 것을 확인했습니다. 제외된 리뷰 작성 API 1개는 실제 예약 이후 흐름과 관련되어 있으며, 현재 MVP 화면에서는 사용하지 않습니다.

이 수치는 보고서 작성 시점의 계약 검증 결과이며 전체 기능의 런타임 성공률이나 최신 커밋의 API 총수를 의미하지 않습니다. 두 저장소의 위 기준 커밋에서 사용자용 컨트롤러의 메서드·경로 30개 중 29개가 `src/api`에 대응합니다. 차이는 예약 리뷰 작성 1개입니다. 홈 추천 연동은 [#206](https://github.com/picon-sw/picon-frontend/pull/206)에서 반영되었습니다.

### 코드 품질 검증

| 검증 항목                 | 최종보고서 기록 |
| ------------------------- | --------------- |
| Lockfile 기반 의존성 설치 | 성공            |
| TypeScript 타입 검사      | 오류 0건        |
| ESLint                    | 오류·경고 0건   |
| Prettier                  | 통과            |
| 프로덕션 빌드             | 성공            |
| 정적 리소스 참조 누락     | 0건             |

별도의 자동 사용자 회귀 테스트 프레임워크는 확인되지 않았으므로, 정적 검사 및 빌드 통과와 전체 사용자 기능 검증을 구분했습니다.

배포 이후에는 카카오 로그인, 탐색 필터, 의뢰 생성, 투표 및 회원 활동 화면의 실제 API 결과와 UI를 비교하고 발견 사항을 수정했습니다. 별도 계정·특정 데이터 상태·외부 서비스 조건이 필요한 검증은 실행 범위를 구분하여 기록했습니다.

- [최종발표 이후 분석 기준 CI](https://github.com/picon-sw/picon-frontend/actions/runs/49825746650)
- [최종발표 이후 분석 기준 Deploy](https://github.com/picon-sw/picon-frontend/actions/runs/49825746860)

## 로컬 실행

저장소 루트에서 Node.js 26 계열(`engines.node: ^26`)과 npm을 사용합니다. npm 버전은 별도로 고정하지 않습니다. 설치 시 prepare가 Husky를 설정합니다.

```bash
node --version
npm --version
npm ci
npm run dev
```

- `vite.config.ts`는 `http://localhost:5173`을 사용합니다. strictPort가 켜져 있어 포트가 사용 중이면 시작에 실패합니다. `/api`는 기본적으로 `http://localhost:8080`으로 전달합니다.
- 로그인하려면 아래 형식으로 루트의 `.env.local`에 카카오 앱의 공개 Client ID를 지정하고 Vite를 다시 시작합니다. 프록시 대상은 기본값과 다를 때만 지정합니다.

```dotenv
VITE_KAKAO_CLIENT_ID=<공개용_카카오_Client_ID>
VITE_API_PROXY_TARGET=http://localhost:8080
```

카카오 앱과 백엔드의 `KAKAO_REDIRECT_URIS`에 `http://localhost:5173/oauth/kakao/callback`을 동일하게 등록합니다. 주소는 브라우저의 origin과 콜백 경로를 합쳐 생성합니다. 서버의 Client ID와 일치시킵니다. Docker 빌드에도 공개 식별자를 전달합니다. `VITE_*`는 공개 가능한 값만 사용하며 Client Secret, 토큰, AWS·AI 인증정보는 넣지 않습니다.

일반 화면에서 쓰는 API는 실행 중인 백엔드가 필요합니다. 전체 서비스를 대체하는 목업 스위치는 없습니다. 백엔드의 가짜 S3 주소로는 실제 사진을 전송할 수 없습니다.

### 품질 검사

```bash
npm run lint
npm run format:check
npm run typecheck
npm run build
```

`typecheck`는 tsc -b, `build`는 tsc -b 후 vite build입니다. `npm run preview`는 빌드 결과 확인용입니다. `npm run lint:fix`와 `npm run format`은 파일을 수정합니다. 실제 서버 통신을 확인하려면 백엔드 실행 환경 및 필요한 외부 서비스 설정이 별도로 준비되어야 합니다.

## 배포 구조

```mermaid
flowchart LR
    A["develop push / 수동 실행"] --> B["AWS OIDC 인증"]
    B --> C["Docker에서 Vite 빌드 · Nginx 패키징"]
    C --> D["ECR 게시"]
    D --> E["SSM 서버 배포"]
    E --> F["배포 명령 결과 확인"]
```

프론트엔드는 Vite로 정적 파일을 빌드한 뒤 Nginx를 이용해 제공하고, 동일 도메인의 API 경로는 Spring Boot 서버로 전달합니다.

CI는 main·develop 대상 PR 및 push에서 npm ci 후 lint, format:check, build를 수행합니다. Deploy는 develop push 또는 수동 실행을 기준으로 별도 워크플로에서 진행되며 Markdown 문서만 바뀌는 경우의 경로 제외 조건이 있습니다.

소개용 이미지 등의 자산은 앱 배포와 구분하기 위해 [Organization](https://github.com/picon-sw)에서 관리할 예정입니다.

## 향후 개선 방향

- 사용자 핵심 흐름에 대한 자동 E2E 및 회귀 테스트 도입
- 이미지 최적화, CDN 적용 및 일관된 조건의 로딩 성능 측정
- 이미지별 스타일 태그 기반 탐색 정확도 개선
- 제안·예약·결제·결과물 전달 및 전문가용 기능의 실제 API 연동
- 접근성·다양한 기기 조건에 대한 추가 검증

## 협업

### 기존 팀 규칙과 배포 동작

아래는 기존 README의 팀 규칙입니다. 팀 문서에서 main은 시연·배포용으로 정의하지만 현재 자동 배포는 develop push를 기준으로 합니다. develop 병합 규칙의 ‘feat에서 PR’ 문구와 작업 유형 목록의 docs·fix 등 적용 범위는 팀 확인 후 변경합니다.

기능·버그 이슈는 [.github/ISSUE_TEMPLATE](.github/ISSUE_TEMPLATE)의 해당 양식을 사용합니다. [PR 템플릿](.github/pull_request_template.md)에는 관련 이슈, 작업 내용, UI 변경 전후 화면과 lint·build 점검, 리뷰어 전달 사항이 있습니다.

PIC:ON 프론트엔드 저장소입니다.

설치 방법, 폴더 구조, 라이브러리 사용법 등은 팀 노션의 **프론트엔드 개발 가이드** 페이지를 참고해주세요.

### 브랜치

| 브랜치             | 역할           | 규칙                                      |
| ------------------ | -------------- | ----------------------------------------- |
| main               | 시연·배포용    | 직접 push 금지, develop에서 PR로만 병합   |
| develop            | 개발 통합      | 직접 push 금지, feat에서 PR로만 병합      |
| type/이슈번호-내용 | 기능·작업 단위 | develop에서 만들어 작업 후 develop으로 PR |

- type/이슈번호-내용
  - type: feat, fix, refactor, docs, chore
  - 이름 규칙: 영문 소문자와 하이픈, 이슈 번호 포함
    - 예시
      - feat/12-request-create-api
      - fix/21-list-paging
- main 브랜치 보호 규칙
  - 삭제 제한
  - 병합 전 PR 필수
    - 1명 이상의 승인 필요
  - 강제 Push 차단
    - git push --force 명령어를 통한 강제 Push를 차단

### Issue 제목, PR 제목, 커밋 메시지

| type     | 용도                           |
| -------- | ------------------------------ |
| feat     | 새 기능                        |
| fix      | 버그 수정                      |
| refactor | 동작 변화 없는 코드 정리       |
| docs     | 문서 수정                      |
| chore    | 설정, 의존성, 빌드, 배포 설정. |

- **예시**
  - feat: 의뢰 등록 API 추가
  - fix: 의뢰 목록 조회 시 페이지 번호 오류 수정

### PR

- PR은 `develop`으로 보내고, 1명 이상 승인 + CI 통과 후 Squash and merge
- 한 PR에는 한 기능만
- UI 변경 시 스크린샷 첨부
- merge 후 작업 브랜치 삭제

### 코드

- 화면은 `src/pages/XxxPage.tsx`, 라우트는 `src/App.tsx`에 추가
- 여러 화면에서 쓰는 컴포넌트는 `src/components/`
- 컴포넌트는 `function` 선언 + named export, props 타입은 `XxxProps`
- `any` 사용 금지
- 파일명: 컴포넌트 `PascalCase.tsx`, 훅 `useXxx.ts`, 그 외 `camelCase.ts`
- 코드 포맷은 Prettier·ESLint가 저장/커밋 시 자동 적용
- PR 전에 `npm run lint`, `npm run build` 확인
- 새 라이브러리 설치 시 PR에 이유 작성

### API · 보안

- API는 `src/api/client.ts`로 `/api` 상대 경로 호출 (서버 주소 직접 작성 금지)
- Secret, API Key, 토큰은 프론트 코드와 `.env`에 넣지 않음
  - `VITE_*` 값은 빌드 결과(JS)에 그대로 들어가 누구나 볼 수 있음
  - 예외: 웹페이지에 공개돼도 되는 식별자(카카오 client_id 등)만 `VITE_*`로 둘 수 있음
- 이미지는 백엔드에서 받은 Pre-signed URL로 업로드·조회
- 카카오 로그인 토큰 교환은 백엔드에서 처리, 토큰을 localStorage에 저장하지 않음
- LLM 기능은 `/api`를 통해서만 호출
