# Tile
![Tile Banner](./assets/TileBanner.png)

> 학교 일과 관리를 위한 리얼타임 시스템 기반 통합형 크로스플랫폼 TimeTable<br>

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Swift](https://img.shields.io/badge/Swift-F05138?style=for-the-badge&logo=swift&logoColor=white)
![SwiftUI](https://img.shields.io/badge/SwiftUI-007ACC?style=for-the-badge&logo=swift&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)

> [!CAUTION]
> `© 2026 Lightframe. All Rights Reserved.` <br>
> **이 Repository의 모든 파일은 소중한 개인 저작권의 보호를 받습니다. 무단 복제 및 도용을 금지합니다.** <br>
> **This repository is NOT open source.** <br>
> 
> Tile 서비스는 개인정보 보호와 보안을 기본 원칙으로 다룹니다. <br> 자세한 내용은 [개인정보 보호 및 보안](./SECURITY.md)을 참고하시거나, 상단 Repository 해더에서, `Security` 탭을 확인하세요.

## 기여자

| 프로필 | GitHub | 역할 | 담당 업무 | 코드 |
| :---: | :---: | :---: | :--- | :---: |
| <img src="https://github.com/justcallmelightt.png" width="80"> | **권율**<br>([@justcallmelightt](https://github.com/justcallmelightt)) | **Creator** | Tile 서비스 기획 및 전반적인 End-to-End 개발 주도<br><details><summary><b>상세 업무 보기 (클릭)</b></summary><blockquote><small><sub>- Tile 서비스 전체 아이디어 기획 및 초기 Product Concept 설계<br>- 서비스 방향성 정의 및 전체 Product Vision 수립<br>- 프로젝트 전체 Frontend Architecture 및 Core System Structure 직접 설계<br>- 핵심 기능 로직 설계 및 주요 Features 대부분 직접 Development<br>- Dynamic Rendering 기반 실시간 UI 업데이트 로직 구현<br>- State Management 및 LocalStorage 기반 사용자 데이터 Persistence 시스템 구현<br>- Modal System, Overlay Logic, Custom Panel 등 Interactive Component Architecture 설계<br>- UI/UX 전체 구조 설계 및 실제 사용 환경 기준 User Flow 지속 개선<br>- Animation, Transition, Motion Interaction 등 세부 Interaction Design 직접 구현 및 최적화<br>- Responsive Layout 설계 및 다양한 Screen Size 환경 대응 구조 설계<br>- Mobile Environment 중심 UX 최적화 및 Device-specific Behavior 직접 구현<br>- Apple Ecosystem (iPhone · iPad · Apple Watch) 기반 Cross-device Experience 설계 및 대응<br>- Apple-like Design Philosophy 기반 Interface Design 및 디테일 조정<br>- 실시간 Timeline, Schedule Tracking, Rolling Clock Animation 등 Live UI System 구현<br>- Performance Optimization 및 불필요한 Re-render 최소화를 위한 구조 개선<br>- 전체 Code Structure 설계 및 Maintainability 고려한 프로젝트 구조 관리<br>- 프로젝트 전반 Development Lifecycle 관리 및 전체 Development Process Lead<br>- 전체 서비스 Architecture 설계부터 Deployment 직전 단계까지 End-to-End Development 주도<br>- 프로젝트 주요 Technical Decision Making 및 전체 기술 스택 방향 결정</sub></small></blockquote></details> | <img src="./assets/code-justcallmelightt.svg" width="84" alt="+38,552 -19,189"> |
| <img src="https://github.com/eonpisa.png" width="80"> | **eonpisa**<br>([@eonpisa](https://github.com/eonpisa)) | **Alpha Tester** | - Tile 서비스 Alpha Tester<br>- Custom TimeTable 기능 Tester<br>- 바이브 코딩<br>- Issues 보고 | <img src="./assets/code-eonpisa.svg" width="84" alt="+119 -110"> |

<sub>2026년 12월 23일 기준. 데이터와 문서까지 모든 파일을 포함하고, 머지 커밋과 봇 커밋은 제외했습니다. 기획과 테스트는 줄 수로 집계되지 않습니다.</sub>

**Tile**은 HTML 방과후 수업 시간에 “간단한 시간표를 직접 만들어보자”는 생각에서 시작한 프로젝트입니다.  
처음에는 정적인 형태의 단순한 시간표 페이지였지만, 만들면서 아쉬운 점이 점점 보이기 시작했습니다.  
“지금 몇 교시인지 바로 알 수 있으면 좋겠다”, “남은 시간을 한눈에 볼 수 있으면 좋겠다”, “현재 교실과 진행 상황까지 함께 보이면 훨씬 편하지 않을까” 같은 고민이 쌓이면서, 이 프로젝트는 단순한 표를 넘어서 **실시간 상태를 반영하는 시간표 웹 프로젝트**로 확장되었습니다.

이 과정에서 단순히 정보를 배치하는 수준에 그치지 않고,  
**사용자가 실제로 보기 편한 구조가 무엇인지**,  
**어떤 정보가 가장 먼저 보여야 하는지**,  
**어떻게 하면 사용 경험이 더 좋아질 수 있는지**,  
**현재 상황을 어떻게 더 직관적으로 전달할 수 있는지**를 계속 고민하며 UI와 기능을 다듬었습니다.  
그 결과 Tile은 단순한 HTML 연습물이 아니라,  
**실사용성을 고려한 프론트엔드 프로젝트이자, 직접 기획하고 개선해 나간 성장형 작업물**이 되었습니다.

이 프로젝트는 여기서 끝나지 않습니다.  
추후에는 사용자가 직접 시간표를 입력하고 커스텀할 수 있도록 확장하여,  
### **어떤 학교든, 어떤 학급이든, 누구든 사용할 수 있는 통합형 TimeTable 서비스**로 발전시키는 것을 목표로 하고 있습니다.  
최종적으로는 **웹과 앱을 모두 아우르는 대통합 시간표 플랫폼** 형태로 돌아오는 것을 지향합니다.

---

## 이 프로젝트가 중요한 이유

Tile은 단순한 시간표 페이지를 만드는 데서 끝난 프로젝트가 아닙니다.  
처음에는 학교 HTML 방과후 수업에서 시작한 작은 작업이었지만, 만들면서 실제 사용성을 고려하게 되었고, 그 과정에서 단순한 정적 페이지를 넘어 **실시간성과 직관성, 사용자 경험을 함께 고민한 프로젝트**로 발전했습니다.

이 프로젝트에는 단순히 시간표를 표로 정리하는 것 이상의 요소가 담겨 있습니다.  
현재 시간이 어느 교시에 해당하는지 계산하고, 남은 시간을 표시하며, 현재 교실과 진행 상황을 한눈에 보여주기 위해 조건 분기와 시간 계산 로직을 직접 구현했습니다.  
또한 사용자가 더 편하게 정보를 확인할 수 있도록 카드형 UI, 시각적 타임라인, 다크 모드, 모바일 대응까지 반영했습니다.

즉 Tile은  
- **정적인 데이터를 실시간 정보처럼 보여주는 방식**
- **사용자 중심으로 정보를 재구성하는 과정**
- **웹 UI와 기능을 함께 개선해 나가는 흐름**  
을 담고 있는 프로젝트입니다.

저에게 이 프로젝트는 단순한 수업 결과물이 아니라,  
작은 아이디어를 실제로 사용할 수 있는 형태로 확장해 나가며  
**기획, 구현, 개선의 과정을 직접 경험한 성장형 프론트엔드 작업물**이라는 점에서 의미가 있습니다.

---

## Tile만의 차별점

Tile의 가장 큰 차별점은 단순한 시간표가 아니라,  
현재 시간과 상황에 맞춰 실시간으로 상태가 바뀌는 **자동화 일과표**에 가깝다는 점입니다.

사용자는 단순히 오늘의 과목만 확인하는 것이 아니라,  
**지금 몇 교시인지**, **쉬는시간인지**, **현재 어떤 교실에 있어야 하는지**,  
그리고 이동수업 과목이라면 **어느 교실로 이동해야 하는지**까지 빠르게 파악할 수 있습니다.

또한 현재 진행 중인 교시의 흐름을 시각적 타임라인으로 표현하여,  
**한 교시가 어느 정도 진행되었는지**를 직관적으로 확인할 수 있도록 구현했습니다.  
즉, 단순한 표 형태의 시간표를 넘어  
**실제 학교생활의 흐름을 반영하는 실사용형 시간표 프로젝트**를 목표로 했습니다.

---

## 핵심 기능

- 실시간 현재 교시 / 쉬는시간 판별
- 남은 시간 및 일과 남은 시간 계산
- 현재 교실 / 담당 선생님 정보 표시
- 이동수업 시 이동해야 할 교실 확인 가능
- 시각적 타임라인 바 구현
- 원본을 보존하는 공유용 임시 편집과 시간표 프리셋 배포
- 다크 모드 지원
- 모바일 대응

## 주요 기능

### 1. 실시간 시간표 표시
현재 시각을 기준으로 지금이 몇 교시인지, 쉬는시간인지, 일과 시간 외인지 자동으로 판별합니다.

### 2. 남은 시간 표시
- 교시 중일 때: 교시 남은 시간 표시
- 쉬는시간일 때: 남은 쉬는 시간 표시
- 오전 6시 ~ 일과 시작 전: 일과 시작까지 남은 시간 표시
- 일과 종료 후: 일과 시간 아님 표시

### 3. 현재 교실 / 선생님 안내
과목에 따라 현재 사용 중인 교실과 담당 선생님 정보를 함께 표시합니다.

### 4. 이동수업 안내
이동수업 과목일 경우, 사용자가 현재 어느 교실로 가야 하는지를 바로 확인할 수 있도록 구성했습니다.

### 5. 타임라인 바
현재 진행 중인 교시의 위치를 빨간 타임라인 바로 시각적으로 표시하여,  
교시 및 일과의 진행 정도를 직관적으로 확인할 수 있습니다.

### 6. UI / UX
- 가독성 높은 카드형 정보 구조
- 반응형 레이아웃
- 다크 모드 지원

### 7. 시간표 공유
자신의 시간표를 소개하는 링크뿐 아니라, 재학생이 학교·학급에 맞게 과목·교실·선생님·메모를 정리한 **공유 프리셋**을 배포할 수 있습니다. 게시 전에는 현재 시간표를 복제한 임시본을 편집하므로 사용 중인 원본 Tile은 바뀌지 않습니다.

제작자는 학교·학급, 교실·선생님, 과목 메모, Tile 메모의 공개 범위를 선택할 수 있습니다. 로그인 없이 만든 짧은 링크는 30일 동안 열 수 있으며, 로그인한 계정에서 만든 링크는 복사하거나 공개 중지·재공개·삭제할 수 있습니다. 받은 사람은 로그인 없이 내용을 미리 보고, 원할 때만 자신의 Tile에 저장합니다. 적용 직전 상태는 되돌리기용으로 보관합니다.

---

## 개인정보 보호 및 보안

- 도구 → 피드백 보내기에서 아이디어 제안과 버그 신고를 작성할 수 있습니다. GitHub 계정으로 최종 등록하며, 등록한 이슈는 공개됩니다.
- 피드백 초안은 페이지 메모리에만 보관합니다. 버튼을 누르면 작성한 내용이 GitHub 이슈 작성 URL로 전달되므로 브라우저 기록에 남을 수 있습니다. 시간표·계정 정보는 자동으로 첨부하지 않습니다.

Tile은 로그인 없이도 사용할 수 있는 로컬 우선 시간표 서비스이며, Google 로그인을 선택한 사용자에게만 Supabase 계정 백업을 제공합니다.

- 학교명, 학년·반, 직접 입력한 시간표, 과목 정보, 메모, 테마와 화면 설정은 사용 중인 브라우저의 `localStorage`에 저장됩니다.
- 로그인하지 않은 사용자의 개인 설정은 Tile 서버의 사용자 계정 데이터베이스에 저장되지 않습니다. 다만 사용자가 시간표 공유를 직접 실행하면 선택한 공개 정보가 짧은 링크 생성을 위해 최대 30일 동안 별도의 공유 레코드로 저장됩니다.
- 로그인 후 사용자가 **현재 데이터 백업**을 직접 선택한 경우에만 현재 Tile 데이터 사본이 Supabase에 저장됩니다. 자동 업로드나 자동 덮어쓰기는 하지 않습니다.
- **백업 불러오기**는 백업 날짜와 학교·학급을 먼저 보여주고 사용자의 명시적 승인을 받은 뒤 적용하며, 적용 전 현재 데이터는 한 번 되돌릴 수 있도록 보관합니다.
- 계정 삭제 시 Supabase 계정과 클라우드 백업은 삭제되지만, 사용 중인 기기의 로컬 시간표는 유지됩니다.
- NEIS 동기화를 선택한 경우에만 학교 검색 및 시간표·급식 조회에 필요한 학교·학년·반 정보가 Vercel의 `/api/neis` 프록시를 거쳐 NEIS Open API로 전송됩니다.
- 시간표 공유를 선택하면 선택한 공개 정보가 Supabase의 공유 레코드에 저장되고, 공개 링크에는 추측하기 어려운 공유 ID만 포함됩니다. 링크를 가진 사람은 공개 중인 내용을 볼 수 있으므로 민감한 정보는 공개 범위에서 제외해야 합니다.
- 시간표와 메모에는 다른 사람의 개인정보나 민감한 정보를 입력하지 않는 것을 권장합니다.
- Google 로그인 과정에서 Google과 Supabase가 이메일, 이름, 프로필 이미지 등 인증에 필요한 계정 정보를 처리할 수 있습니다.

자세한 내용은 [개인정보 보호 및 보안](./SECURITY.md)을 참고하세요.

## 배포와 환경 변수

Tile은 GitHub Pages와 Vercel 배포를 함께 고려합니다.

- GitHub Pages는 정적 호스팅이므로 브라우저에서 사용하는 API 키를 완전히 숨길 수 없습니다.
- Vercel 배포판은 `/api/neis` 서버리스 프록시를 통해 NEIS 요청을 보내며, 실제 키는 Vercel Environment Variables의 `NEIS_KEY`에만 저장합니다.
- Supabase 브라우저용 Publishable Key는 공개되어도 되는 값이지만, `SUPABASE_SECRET_KEY`는 계정 삭제 API에서만 사용하고 Vercel 서버 환경변수에만 저장합니다.
- `tile_backups` 테이블은 Row Level Security를 사용해 로그인 사용자가 자신의 행만 읽고 수정하거나 삭제할 수 있도록 제한합니다.
- 로그인 공유 레코드는 Row Level Security로 소유자만 목록 조회·수정·삭제할 수 있습니다. 비로그인 공유 생성 API는 허용된 Tile 배포 출처, 150KB 입력 제한, 네트워크 식별값의 단방향 해시를 이용한 시간당 5회 제한과 30일 만료를 적용합니다. 공개 조회 API는 활성화되고 만료되지 않은 공유 ID 한 건만 반환하며 목록 탐색은 허용하지 않습니다.
- `config.js`, `.env`, `.env.*`는 `.gitignore`에 포함되어 있으므로 실제 키를 커밋하지 않습니다.
- 공개 저장소에는 `config.public.js`, `config.example.js`, `.env.example`만 포함합니다.

Vercel 환경변수:

```bash
NEIS_KEY=your_neis_open_api_key
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SECRET_KEY=sb_secret_YOUR_SERVER_ONLY_KEY
```

로컬에서 키를 테스트해야 한다면 `config.example.js`를 참고해 `config.js`를 만들되, 실제 키는 절대 커밋하지 마세요.

Google 로그인 설정 순서:

1. Supabase SQL Editor에서 `supabase/migrations/20260810_google_auth_mvp.sql`을 실행합니다.
2. `supabase/migrations/20260827_timetable_shares.sql`, `20260904_share_service_role_select.sql`, `20260904_anonymous_short_shares.sql`을 순서대로 실행해 공유 프리셋과 짧은 비로그인 링크를 준비합니다.
3. Supabase Authentication의 Google Provider를 활성화합니다.
4. Google Cloud OAuth Client의 승인된 Redirect URI에 `https://YOUR_PROJECT.supabase.co/auth/v1/callback`을 등록합니다.
5. Supabase Redirect URL 허용 목록에 `https://tile0.vercel.app/`과 개발 주소 `http://127.0.0.1:5506/`을 등록합니다.
6. `config.public.js`의 `TILE_AUTH_CONFIG`에 Project URL과 브라우저용 Publishable Key를 입력합니다.
7. Vercel에 `SUPABASE_URL`, `SUPABASE_SECRET_KEY`를 등록합니다.

계정 설정의 Google 연결 버튼으로 이메일 계정에 Google 로그인을 추가하려면 Supabase **Authentication → Sign In / Providers → User Signups → Allow manual linking**을 켭니다. Google로 만든 계정에는 로그인 상태에서 비밀번호를 설정해 같은 사용자 ID에 이메일 로그인을 추가할 수 있습니다. 같은 인증된 이메일의 로그인 방식은 Supabase가 자동 연결하지만, 이미 서로 다른 사용자 ID로 생성된 두 계정의 백업을 이 기능이 합치지는 않습니다.

Google 계정 선택 뒤 `Unable to exchange external code`가 표시되고 Supabase Auth 로그에 `invalid_client` / `The provided client secret is invalid`가 기록되면, Google Cloud Console에서 해당 OAuth 웹 클라이언트의 새 client secret을 발급하고 Supabase Authentication → Sign In / Providers → Google의 Client Secret을 갱신해야 합니다. 저장 후 실제 배포 주소에서 다시 로그인해 확인합니다. 브라우저 코드나 Vercel 환경변수에 Google client secret을 넣지 않습니다.

이메일 가입 요청의 성공 응답만으로 메일 발송을 확정할 수 없습니다. 이미 인증된 주소로 재가입하면 계정 존재 여부를 숨기는 응답이 돌아오며 메일은 다시 발송되지 않을 수 있습니다. 기존 사용자는 로그인하거나 비밀번호 재설정 절차를 이용합니다.

GitHub Pages 배포 체크가 `deployment_queued`에서 오래 멈추면 저장소의 **Settings → Pages → Build and deployment**에서 Source를 `GitHub Actions`로 맞춘 뒤, 포함된 `.github/workflows/pages.yml` 워크플로로 배포하세요. Vercel만 정식 배포판으로 쓸 경우 GitHub Pages를 비활성화하면 Pages deploy 체크 자체가 생성되지 않습니다.

---

## 로드맵

- [x] 웹 시간표 구현
- [x] 실시간 현재 교시 감지
- [x] 남은 시간 표시
- [x] 강의실 / 담당 교사 정보
- [x] 다크 모드
- [x] 모바일 반응형 UI
- [x] 시간표 공유용 임시 편집, 공개 범위 선택, 프리셋 배포·관리 및 적용 전 미리보기
- [x] 앱에서 오프라인 상태일 경우 앱 내장 로컬 HTML로 Fallback (iOS)
- [x] Google 로그인 및 수동 계정 백업 MVP
- [ ] 사용자 별 맞춤형 학교 시간표 편집기
- [ ] 사용자 별 맞춤형 수업 설정
- [x] 웹 호스팅
- [ ] 웹 서비스 버전
- [x] 앱 제작 (iOS)
- [ ] 앱 서비스 버전
- [ ] 통합 시간표 플랫폼

## 파일 구조

```bash
index.html
style.css
script.js
auth.js                # Google 로그인, 계정 백업·복원 UI
share.js               # 공유용 임시 편집, 프리셋 게시·미리보기·관리 UI
neis.js                 # TypeScript build output used by the browser
timetable-model.js      # 시간표 데이터와 시간 계산 (src/timetable-model.ts의 빌드 결과물)
feedback.js             # React 의견 창 (src/feedback.tsx의 빌드 결과물)
src/neis.ts             # Typed NEIS browser client
src/types.d.ts          # Shared Tile and NEIS types
api/neis.ts             # Vercel NEIS proxy
api/account.ts          # 인증된 사용자 계정 삭제 API
api/share.ts            # 짧은 비로그인 링크 생성과 활성 공유 프리셋 조회 API
supabase/migrations/    # 백업·공유 테이블과 RLS 정책
data/default-timetable.json
package.json
tsconfig.json
README.md
```

## 개발 환경

```bash
npm install
npm run typecheck
npm run build
```

`npm run build` compiles `src/neis.ts`, `src/timetable-model.ts`, and `src/feedback.tsx` to `neis.js`, `timetable-model.js`, and `feedback.js`, then runs the full TypeScript type check. Edit the files in `src/`, not the build outputs: every deployment regenerates them.
