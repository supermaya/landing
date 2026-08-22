import { collection, getDocs, query, where } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';

const SAMPLE_POSTS = [
  {
    id: 'guide-yunshou',
    category: '태극권',
    title: '운수(雲手): 팔이 아닌 몸으로 구름을 그리다',
    summary: '척추를 곧게 세우고 지면 반발력을 허리 회전으로 연결하는 운수의 핵심 원리를 단계별로 설명합니다.',
    imageUrl: '/assets/blog/yunshou-principles.png',
    imageUrls: ['/assets/blog/yunshou-principles.png'],
    difficulty: '초급',
    duration: '12분',
    contentId: 'taichi-yunshou',
    movementSteps: [
      '턱을 가볍게 당기고 정수리는 위로, 골반과 발은 아래로 가라앉혀 척추를 세웁니다.',
      '양발로 지면을 안정적으로 딛고 무릎을 부드럽게 굽혀 반발력을 받을 준비를 합니다.',
      '팔을 먼저 보내지 않고 허리와 몸통을 회전해 팔이 자연스럽게 따라오게 합니다.',
      '위 손은 얼굴과 가슴 사이를 지나고 아래 손은 아랫배 앞에서 둥근 공간을 유지합니다.',
      '중심을 반대쪽 다리로 옮기며 몸통 회전과 두 손의 높낮이를 부드럽게 교대합니다.',
      '좌우 움직임을 끊지 않고 구름이 흐르듯 연결하되 척추의 수직축은 유지합니다.',
    ],
    keyPoints: [
      '운수의 주동력은 팔이 아니라 발에서 시작해 허리와 척추로 전달되는 몸통 회전입니다.',
      '어깨와 팔꿈치의 힘을 빼고 겨드랑이 아래에 작은 공간을 유지합니다.',
      '기운은 아래로 가라앉히되 정수리는 위로 뻗어 상하의 균형을 만듭니다.',
      '손만 좌우로 흔들지 말고 시선, 몸통, 골반, 체중 이동을 하나로 연결합니다.',
    ],
    cautions: [
      '허리를 비틀어 억지로 회전하지 말고 고관절과 흉추가 함께 움직이게 합니다.',
      '무릎이 발끝 안쪽으로 무너지거나 상체가 좌우로 기울지 않도록 합니다.',
      '어깨 통증이나 허리 통증이 느껴지면 가동 범위와 자세 높이를 줄입니다.',
    ],
    content: `## 운수의 동작 원리
운수는 두 손으로 구름을 밀어내는 모양처럼 보이지만, 실제로는 팔의 힘으로 손을 이동시키는 동작이 아닙니다. 양발이 지면을 딛어 만든 반발력이 다리와 허리로 전달되고, 척추를 축으로 몸통이 회전하면서 팔이 자연스럽게 따라 움직입니다.

## 팔이 아닌 몸으로 움직이기
팔부터 움직이면 어깨가 올라가고 손의 궤적이 끊어지기 쉽습니다. 먼저 허리와 가슴의 방향을 바꾸고, 이 회전이 팔꿈치와 손끝으로 이어지는 순서를 느껴보세요. 손은 몸통 회전의 결과입니다.

## 척추와 바른 자세
턱은 가볍게 당기고 정수리는 천장 쪽으로 뻗습니다. 가슴을 과도하게 내밀지 않고 허리를 꺾지 않은 중립 자세를 유지합니다. 이 수직축이 흔들리지 않아야 좌우 회전이 부드럽고 안정적으로 이어집니다.

## 지면 반발력 활용
발바닥 전체로 바닥을 딛고 한쪽 다리에서 반대쪽 다리로 중심을 옮깁니다. 바닥을 미는 힘이 무릎과 고관절을 거쳐 허리 회전으로 전달되면 팔에 불필요한 힘을 주지 않아도 손이 넓고 둥근 궤적을 그립니다.

## 침기와 척추 세우기
침기는 몸을 축 늘어뜨리는 것이 아니라 불필요한 긴장을 내려놓고 중심을 아래에 두는 감각입니다. 골반과 발은 무겁게 가라앉히면서 정수리는 위로 세워 상하로 길어지는 느낌을 유지합니다.

## 연습 방법
처음에는 손의 모양보다 발바닥 압력과 몸통 방향에 집중해 좌우 8회씩 천천히 반복합니다. 다음에는 어깨와 팔꿈치의 긴장을 확인하고, 마지막으로 시선과 호흡을 회전에 맞춰 하나의 흐름으로 연결합니다.`,
    theme: 'from-slate-700 to-emerald-950',
    featured: true,
    readTime: 6,
    publishedAt: '2026-08-15',
  },
  {
    id: 'guide-taekwondo', category: '태권도', title: '품새의 완성도를 높이는 중심 이동 3단계',
    summary: '발의 위치보다 먼저 확인해야 할 체중 이동과 시선 처리의 기본을 알아봅니다.',
    imageUrl: '/assets/blog/taekwondo-stance.png', imageUrls: ['/assets/blog/taekwondo-stance.png', '/assets/blog/taekwondo-weight-shift.png'],
    content: `## 동작의 목적
정확한 품새는 손발의 모양만으로 완성되지 않습니다. 준비 자세에서 다음 서기로 이동할 때 중심이 흔들리지 않고, 시선과 호흡이 기술의 방향과 일치해야 힘이 끊기지 않습니다.

## 1단계 · 지지발을 만든다
이동하기 전 뒤꿈치·엄지발가락 아래·새끼발가락 아래의 세 지점이 바닥을 누르는지 확인합니다. 무릎은 발끝 방향을 따르고 상체는 길게 세웁니다. 이때 발가락을 움켜쥐면 발목이 굳으므로 바닥을 넓게 느끼세요.

## 2단계 · 몸통과 골반을 함께 보낸다
골반만 먼저 밀거나 어깨가 뒤에 남으면 중심이 두 번 흔들립니다. 지지발로 바닥을 밀며 명치와 골반이 같은 속도로 이동하도록 연습합니다. 시선은 발보다 먼저 다음 공격 또는 방어 방향을 향합니다.

## 3단계 · 끝 자세를 1초 고정한다
앞발이 닿은 뒤 곧바로 다음 동작으로 넘어가지 말고 1초간 정지합니다. 양발의 간격, 무릎 방향, 골반 높이, 주먹의 종료 위치를 순서대로 확인하세요.

## 자주 발생하는 실수
앞발부터 급하게 내딛기, 뒤꿈치가 들리기, 이동 중 상체가 좌우로 기울기, 기술이 끝나기 전에 시선이 돌아오는 동작이 대표적입니다. 속도를 60%로 낮추면 어느 구간에서 균형이 무너지는지 쉽게 찾을 수 있습니다.

## StepMaster 연습 루틴
느린 속도로 좌우 5회씩 반복하고 정확도 점수를 확인합니다. 이후 80% 속도 5회, 실제 속도 3회로 올립니다. 통증이 느껴지면 즉시 중단하고 서기 폭과 무릎 각도를 줄이세요.`,
    theme: 'from-blue-600 to-indigo-950', featured: true, readTime: 4, publishedAt: '2026-08-12'
  },
  {
    id: 'guide-yoga', category: '요가', title: '하루 10분, 몸의 균형을 되찾는 아침 요가',
    summary: '호흡과 정렬에 집중하는 짧고 효과적인 데일리 루틴입니다.',
    imageUrl: '/assets/blog/yoga-cat-cow.png', imageUrls: ['/assets/blog/yoga-cat-cow.png', '/assets/blog/yoga-downward-dog.png'],
    content: `## 루틴의 목표
아침에는 굳은 관절을 깊게 늘리기보다 호흡과 함께 가동 범위를 천천히 회복하는 것이 중요합니다. 이 10분 루틴은 척추·어깨·골반을 순서대로 깨우고 몸의 좌우 차이를 확인합니다.

## 1분 · 호흡과 산 자세
양발을 골반 너비로 두고 발바닥 네 모서리를 고르게 누릅니다. 코로 4초간 들이마시고 6초간 내쉬는 호흡을 세 번 반복합니다. 어깨를 끌어내리고 정수리는 위로 길어지는 느낌을 만드세요.

## 3분 · 고양이-소 자세
손목은 어깨 아래, 무릎은 골반 아래에 둡니다. 들숨에 가슴을 열고 날숨에 배꼽을 바라보며 등을 둥글게 만듭니다. 목만 과하게 꺾지 말고 꼬리뼈부터 움직임이 이어지도록 다섯 호흡 반복합니다.

## 3분 · 다운독
손바닥 전체로 바닥을 밀고 엉덩이를 뒤와 위로 보냅니다. 무릎은 충분히 굽혀도 좋습니다. 허리를 길게 만드는 것이 뒤꿈치를 바닥에 붙이는 것보다 우선입니다.

## 2분 · 낮은 런지
한 발을 손 사이로 가져와 뒤쪽 무릎을 바닥에 둡니다. 앞 무릎이 발목을 지나치지 않게 하고 골반 정면을 유지한 채 좌우 다섯 호흡씩 머뭅니다.

## 마무리와 주의사항
산 자세로 돌아와 좌우 발의 압력과 호흡 변화를 관찰합니다. 날카로운 통증이나 저림이 있으면 범위를 줄이거나 중단하세요. StepMaster에서는 속도보다 관절 정렬과 호흡 리듬을 먼저 확인합니다.`,
    theme: 'from-emerald-500 to-teal-900', readTime: 3, publishedAt: '2026-08-09'
  },
  {
    id: 'guide-taichi', category: '태극권', title: '느린 움직임이 만드는 강한 하체',
    summary: '태극권의 기본 보법과 부드러운 체중 전환을 단계별로 소개합니다.',
    imageUrl: '/assets/blog/taichi-weight-shift.png', imageUrls: ['/assets/blog/taichi-weight-shift.png', '/assets/blog/taichi-step.png'],
    content: `## 느림 속에서 중심을 찾는 이유
태극권의 보법은 한쪽 발이 충분히 안정된 뒤 다른 발을 움직입니다. 이 순서가 지켜지면 하체 근육과 균형 감각을 안전하고 세밀하게 훈련할 수 있습니다.

## 준비 자세
양발을 어깨너비로 평행하게 두고 무릎을 살짝 굽힙니다. 꼬리뼈를 아래로 떨어뜨리고 정수리는 위로 당겨지는 느낌을 유지합니다. 어깨와 손에는 힘을 빼고 시선은 수평으로 둡니다.

## 체중 70% 이동
숨을 내쉬며 한쪽 고관절 위로 체중을 천천히 옮깁니다. 지지하는 무릎이 안쪽으로 무너지지 않도록 발끝 방향과 맞춥니다. 반대쪽 발을 살짝 들어 올릴 수 있다면 중심 이동이 완료된 것입니다.

## 빈 발을 내딛는 순서
가벼워진 발의 뒤꿈치를 먼저 놓고 발바닥을 부드럽게 펼칩니다. 새 발이 바닥을 확인하기 전에는 체중을 보내지 않습니다. 발이 안정된 뒤 들숨과 함께 중심을 가운데로 이동합니다.

## 상체의 긴 축 유지
체중이 좌우로 이동해도 머리 높이와 척추의 수직선은 크게 변하지 않아야 합니다. 어깨가 먼저 움직이거나 허리가 꺾이면 보폭을 줄이세요.

## 8회 연습
좌우 이동을 한 세트로 하여 8회 반복합니다. 4초 이동·2초 정지 리듬을 유지하고 StepMaster의 좌우 균형 표시로 체중이 급하게 넘어가는 구간을 확인하세요.`,
    theme: 'from-amber-500 to-orange-900', readTime: 5, publishedAt: '2026-08-05'
  },
  {
    id: 'guide-dance', category: '댄스', title: '리듬을 몸으로 익히는 8카운트 연습법',
    summary: '안무를 외우기 전에 박자와 무게 중심을 연결하는 방법입니다.',
    imageUrl: '/assets/blog/dance-count.png', imageUrls: ['/assets/blog/dance-count.png', '/assets/blog/dance-weight-shift.png'],
    content: `## 안무보다 먼저 익혀야 할 것
동작 순서만 외우면 음악이 빨라질 때 몸이 굳기 쉽습니다. 8카운트의 강약과 발의 체중 이동을 먼저 연결하면 팔과 상체 동작을 더해도 리듬이 유지됩니다.

## 1단계 · 박수로 음악 나누기
음악을 들으며 1부터 8까지 소리 내어 세고 강박에 크게 박수칩니다. 악센트가 들어가는 카운트에는 표시를 해 두세요. 음악 없이도 같은 간격으로 셀 수 있을 때까지 반복합니다.

## 2단계 · 발 스텝만 연습하기
상체는 편안하게 두고 발과 무게 중심만 움직입니다. 발을 옮기는 순간과 체중이 완전히 실리는 순간을 구분하세요. 무릎을 가볍게 사용하면 박자 사이의 움직임이 부드러워집니다.

## 3단계 · 몸통과 팔을 층층이 추가하기
골반, 가슴, 팔 순서로 한 요소씩 추가합니다. 새 요소를 넣었을 때 발의 박자가 흔들리면 바로 이전 단계로 돌아갑니다. 어려운 구간은 4카운트 단위로 나눕니다.

## 속도 올리는 방법
원곡의 60%에서 세 번 연속 성공하면 70%, 80%, 90%로 올립니다. 틀린 채 반복하지 말고 한 번 멈춘 뒤 시작 위치와 방향을 다시 확인하세요.

## StepMaster 체크 포인트
손끝 모양보다 중심이 정확한 카운트에 이동했는지 먼저 봅니다. 좌우 동작의 크기, 골반 높이, 팔이 목표 위치에 도착하는 시간을 비교해 안무의 완성도를 높이세요.`,
    theme: 'from-fuchsia-600 to-purple-950', readTime: 4, publishedAt: '2026-08-01'
  },
  {
    id: 'guide-fitness', category: '헬스', title: '스쿼트 자세에서 가장 먼저 확인할 세 가지',
    summary: '발바닥 압력, 무릎 방향, 척추 정렬을 한 번에 점검합니다.',
    imageUrl: '/assets/blog/fitness-setup.png', imageUrls: ['/assets/blog/fitness-setup.png', '/assets/blog/fitness-squat.png'],
    content: `## 깊이보다 정렬이 먼저입니다
스쿼트의 목표는 가능한 한 낮게 앉는 것이 아니라 발목·무릎·고관절이 안정된 상태에서 힘을 만드는 것입니다. 맨몸으로 세 가지 기준을 익힌 뒤 중량을 추가하세요.

## 체크 1 · 발바닥 삼각 지지
엄지발가락 아래, 새끼발가락 아래, 뒤꿈치가 모두 바닥에 닿아야 합니다. 발가락을 움켜쥐지 말고 발바닥으로 바닥을 넓게 누릅니다. 내려갈 때 뒤꿈치나 발 안쪽이 들리면 깊이를 줄입니다.

## 체크 2 · 무릎과 발끝 방향
무릎은 두 번째와 세 번째 발가락 사이 방향으로 움직입니다. 무릎을 억지로 바깥으로 벌리기보다 발 전체의 압력을 유지하면서 자연스럽게 정렬하세요.

## 체크 3 · 척추와 몸통
숨을 들이마셔 배와 옆구리를 360도로 팽창시키고 몸통을 단단하게 만듭니다. 엉덩이를 뒤로 보내면서 가슴과 골반이 함께 내려갑니다. 허리가 과하게 꺾이거나 바닥에서 말리지 않는 범위까지만 앉습니다.

## 초보자 연습법
의자를 뒤에 두고 3초 동안 앉아 엉덩이가 살짝 닿으면 바로 일어납니다. 8회씩 3세트, 세트 사이 60초 휴식으로 시작하세요.

## 안전 주의사항
무릎·허리·고관절에 날카로운 통증이 있으면 즉시 중단합니다. StepMaster의 측면 보기에서 몸통 각도와 발뒤꿈치 접지를 먼저 확인하고 필요하면 전문가에게 평가받으세요.`,
    theme: 'from-rose-600 to-red-950', readTime: 4, publishedAt: '2026-07-28'
  },
  {
    id: 'guide-golf', category: '골프', title: '일관된 스윙을 만드는 어드레스 체크',
    summary: '스윙 전 정렬과 체중 배분을 매번 같은 기준으로 점검해 보세요.',
    imageUrl: '/assets/blog/golf-address.png', imageUrls: ['/assets/blog/golf-address.png', '/assets/blog/golf-backswing.png'],
    content: `## 스윙은 공을 치기 전에 결정됩니다
어드레스가 매번 달라지면 좋은 스윙을 반복하기 어렵습니다. 공과의 거리, 몸의 정렬, 그립 압력을 같은 순서로 확인하는 프리샷 루틴을 만드세요.

## 공과 발의 위치
중간 아이언 기준으로 공은 양발 중앙보다 약간 왼쪽에 둡니다. 양발은 어깨너비 정도로 벌리고 체중을 좌우에 고르게 싣습니다. 발가락이나 뒤꿈치 한쪽으로 쏠리지 않게 합니다.

## 힙힌지와 척추 각도
무릎을 먼저 깊게 굽히지 말고 고관절에서 상체를 숙입니다. 엉덩이는 뒤로 빠지고 등은 자연스러운 중립을 유지합니다. 팔은 어깨 아래로 편안하게 떨어뜨립니다.

## 목표선 정렬
클럽 페이스를 먼저 목표에 맞춘 뒤 발끝선, 무릎선, 골반선, 어깨선을 평행하게 정리합니다. 어깨가 목표 왼쪽이나 오른쪽을 향하지 않는지 뒤에서 확인하세요.

## 백스윙 첫 구간
손으로 클럽을 급하게 들어 올리지 말고 가슴과 팔이 함께 움직입니다. 오른발 안쪽의 압력을 유지하며 상체를 회전하고, 머리를 억지로 고정하지 않습니다.

## 매번 같은 체크 순서
클럽 페이스 → 발 위치 → 체중 → 힙힌지 → 시선 순서로 점검합니다. StepMaster에서 어드레스와 백스윙 정지 화면을 비교하면 라운드마다 달라지는 부분을 빠르게 찾을 수 있습니다.`,
    theme: 'from-lime-600 to-green-950', readTime: 4, publishedAt: '2026-07-24'
  }
];

let posts = [];
let loaded = false;
let activeCategory = '전체';

function dateValue(value) {
  if (!value) return 0;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  return new Date(value).getTime() || 0;
}

function formatDate(value) {
  const millis = dateValue(value);
  return millis ? new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' }).format(millis) : 'StepMaster 에디터';
}

function visual(post, className = 'h-52') {
  if (post.imageUrl) {
    const image = document.createElement('img');
    image.src = post.imageUrl;
    image.alt = post.title || '';
    image.loading = 'lazy';
    image.className = `w-full ${className} object-cover`;
    image.addEventListener('error', () => image.replaceWith(visual({ ...post, imageUrl: '' }, className)));
    return image;
  }
  const box = document.createElement('div');
  box.className = `blog-card-visual w-full ${className} bg-gradient-to-br ${post.theme || 'from-slate-600 to-zinc-950'}`;
  box.innerHTML = `<span>${post.category || 'MOVEMENT'}</span><strong aria-hidden="true">${(post.category || 'SM').slice(0, 2)}</strong>`;
  return box;
}

function postMeta(post) {
  return [post.category, formatDate(post.publishedAt || post.updatedAt), post.readTime ? `${post.readTime}분 읽기` : ''].filter(Boolean).join(' · ');
}

function createCard(post) {
  const card = document.createElement('article');
  card.className = 'blog-post-card bg-white rounded-2xl overflow-hidden border border-gray-200';
  card.appendChild(visual(post));
  const body = document.createElement('div');
  body.className = 'p-6';
  const meta = document.createElement('p'); meta.className = 'text-xs font-bold text-blue-600'; meta.textContent = postMeta(post);
  const title = document.createElement('h3'); title.className = 'text-xl font-bold text-gray-900 mt-3 leading-snug'; title.textContent = post.title || '제목 없음';
  const summary = document.createElement('p'); summary.className = 'text-gray-600 mt-3 line-clamp-3 leading-6'; summary.textContent = post.summary || String(post.content || '').slice(0, 140);
  const button = document.createElement('button'); button.type = 'button'; button.className = 'blog-read-link'; button.textContent = '자세히 읽기 →'; button.addEventListener('click', () => showPost(post.id));
  body.append(meta, title, summary, button); card.appendChild(body); return card;
}

function renderFeatured(filtered) {
  const section = document.getElementById('blog-featured-section');
  const container = document.getElementById('blog-featured');
  if (!section || !container) return;
  const post = filtered.find((item) => item.featured) || filtered[0];
  section.classList.toggle('hidden', !post); container.replaceChildren();
  if (!post) return;
  const article = document.createElement('article'); article.className = 'blog-featured-card grid md:grid-cols-2 bg-white rounded-3xl overflow-hidden border border-gray-200';
  article.appendChild(visual(post, 'h-64 md:h-full min-h-[320px]'));
  const body = document.createElement('div'); body.className = 'p-7 md:p-10 flex flex-col justify-center';
  const meta = document.createElement('p'); meta.className = 'text-xs font-bold text-blue-600'; meta.textContent = postMeta(post);
  const title = document.createElement('h2'); title.className = 'text-2xl md:text-4xl font-black text-gray-900 mt-4 leading-tight'; title.textContent = post.title;
  const summary = document.createElement('p'); summary.className = 'text-gray-600 mt-4 leading-7'; summary.textContent = post.summary || '';
  const button = document.createElement('button'); button.type = 'button'; button.className = 'self-start mt-7 rounded-full bg-zinc-900 text-white px-6 py-3 text-sm font-bold hover:bg-blue-700 transition'; button.textContent = '추천 콘텐츠 읽기'; button.addEventListener('click', () => showPost(post.id));
  body.append(meta, title, summary, button); article.appendChild(body); container.appendChild(article);
}

function render() {
  const list = document.getElementById('blog-list'); if (!list) return;
  const filtered = activeCategory === '전체' ? posts : posts.filter((post) => post.category === activeCategory);
  list.replaceChildren(...filtered.map(createCard));
  list.classList.toggle('hidden', filtered.length === 0);
  document.getElementById('blog-empty')?.classList.toggle('hidden', filtered.length !== 0);
  const count = document.getElementById('blog-result-count'); if (count) count.textContent = `${filtered.length}개의 글`;
  const title = document.getElementById('blog-list-title'); if (title) title.textContent = activeCategory === '전체' ? '최신 콘텐츠' : `${activeCategory} 콘텐츠`;
  renderFeatured(filtered);
  document.querySelectorAll('[data-blog-category]').forEach((button) => {
    const selected = button.dataset.blogCategory === activeCategory;
    button.classList.toggle('bg-zinc-900', selected); button.classList.toggle('text-white', selected);
    button.classList.toggle('bg-white', !selected); button.classList.toggle('text-gray-700', !selected);
    button.setAttribute('aria-pressed', String(selected));
  });
}

function showList() {
  document.getElementById('blog-detail')?.classList.add('hidden');
  document.getElementById('blog-category-filters')?.closest('nav')?.classList.remove('hidden');
  document.getElementById('blog-latest-header')?.classList.remove('hidden');
  render();
}

function showPost(id) {
  const post = posts.find((item) => item.id === id); if (!post) return;
  document.getElementById('blog-category-filters')?.closest('nav')?.classList.add('hidden');
  document.getElementById('blog-featured-section')?.classList.add('hidden');
  document.getElementById('blog-latest-header')?.classList.add('hidden');
  document.getElementById('blog-list')?.classList.add('hidden');
  document.getElementById('blog-empty')?.classList.add('hidden');
  document.getElementById('blog-detail')?.classList.remove('hidden');
  const image = document.getElementById('blog-detail-image');
  if (image) image.classList.add('hidden');
  document.getElementById('blog-detail-meta').textContent = postMeta(post);
  document.getElementById('blog-detail-title').textContent = post.title || '제목 없음';
  const content = document.getElementById('blog-detail-content');
  if (content) {
    content.replaceChildren();
    const facts = [
      post.difficulty ? ['난이도', post.difficulty] : null,
      post.duration ? ['소요 시간', post.duration] : null,
      post.contentId ? ['콘텐츠 ID', post.contentId] : null,
    ].filter(Boolean);
    if (facts.length) {
      const factGrid = document.createElement('div');
      factGrid.className = 'grid grid-cols-1 sm:grid-cols-3 gap-3 mb-9';
      facts.forEach(([label, value]) => {
        const item = document.createElement('div');
        item.className = 'rounded-xl bg-slate-50 border border-slate-200 px-4 py-3';
        const name = document.createElement('p'); name.className = 'text-xs font-bold text-slate-500'; name.textContent = label;
        const text = document.createElement('p'); text.className = 'font-bold text-slate-900 mt-1'; text.textContent = value;
        item.append(name, text); factGrid.appendChild(item);
      });
      content.appendChild(factGrid);
    }

    const appendGuide = (title, items, tone = 'blue') => {
      if (!Array.isArray(items) || !items.length) return;
      const section = document.createElement('section');
      section.className = `rounded-2xl border p-6 mb-7 ${tone === 'amber' ? 'bg-amber-50 border-amber-200' : 'bg-white border-slate-200'}`;
      const heading = document.createElement('h3'); heading.className = 'text-xl font-black text-slate-900'; heading.textContent = title;
      const list = document.createElement('ol'); list.className = 'mt-4 space-y-3';
      items.forEach((value, index) => {
        const row = document.createElement('li'); row.className = 'flex gap-3 leading-7 text-slate-700';
        const badge = document.createElement('span'); badge.className = 'flex-none w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center'; badge.textContent = String(index + 1);
        const text = document.createElement('span'); text.textContent = value;
        row.append(badge, text); list.appendChild(row);
      });
      section.append(heading, list); content.appendChild(section);
    };

    appendGuide('단계별 동작', post.movementSteps);
    appendGuide('핵심 포인트', post.keyPoints);
    appendGuide('주의사항', post.cautions, 'amber');
    const images = [...new Set([...(Array.isArray(post.imageUrls) ? post.imageUrls : []), post.imageUrl].filter(Boolean))];
    const blocks = String(post.content || '').split(/\n\s*\n/).filter(Boolean);
    let imageIndex = 0;
    blocks.forEach((block, index) => {
      if (block.startsWith('## ')) {
        const heading = document.createElement('h3'); heading.textContent = block.slice(3); content.appendChild(heading);
      } else {
        const paragraph = document.createElement('p'); paragraph.textContent = block; content.appendChild(paragraph);
      }
      if (images[imageIndex] && (index === 1 || index === 4 || (index === blocks.length - 1 && imageIndex < images.length))) {
        const figure = document.createElement('figure'); figure.className = 'blog-story-figure';
        const detailImage = document.createElement('img'); detailImage.src = images[imageIndex]; detailImage.alt = `${post.title} 동작 예시 ${imageIndex + 1}`; detailImage.loading = 'lazy';
        const caption = document.createElement('figcaption'); caption.textContent = `${post.category} 핵심 동작 ${imageIndex + 1}`;
        figure.append(detailImage, caption); content.appendChild(figure); imageIndex++;
      }
    });
    while (images[imageIndex]) {
      const figure = document.createElement('figure'); figure.className = 'blog-story-figure';
      const detailImage = document.createElement('img'); detailImage.src = images[imageIndex]; detailImage.alt = `${post.title} 동작 예시 ${imageIndex + 1}`; detailImage.loading = 'lazy';
      figure.appendChild(detailImage); content.appendChild(figure); imageIndex++;
    }
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function load(force = false) {
  if (loaded && !force) { showList(); return; }
  const loading = document.getElementById('blog-loading'); loading?.classList.remove('hidden');
  try {
    const snapshot = await Promise.race([
      getDocs(query(collection(window.firebaseDB, 'blogPosts'), where('published', '==', true))),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Firestore timeout')), 2500)),
    ]);
    const remotePosts = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    const remoteIds = new Set(remotePosts.map((post) => post.id));
    const sampleStories = SAMPLE_POSTS.filter((post) => !remoteIds.has(post.id));
    posts = [...remotePosts, ...sampleStories];
  } catch (error) {
    console.warn('[Blog] 기본 콘텐츠를 표시합니다:', error.message); posts = SAMPLE_POSTS;
  }
  posts.sort((a, b) => dateValue(b.publishedAt || b.updatedAt) - dateValue(a.publishedAt || a.updatedAt));
  loaded = true; loading?.classList.add('hidden'); render();
}

document.querySelectorAll('[data-blog-category]').forEach((button) => button.addEventListener('click', () => { activeCategory = button.dataset.blogCategory || '전체'; render(); }));
document.getElementById('blog-back-button')?.addEventListener('click', showList);
window.StepMasterBlog = { load, showPost, filter: (category) => { activeCategory = category; render(); } };
if (document.getElementById('blog-page')?.classList.contains('active')) load();
