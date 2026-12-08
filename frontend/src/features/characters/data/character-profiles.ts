import type { CharacterProfile } from '@/features/characters/types/character-types';

/**
 * Profiles of the neighbours of Dotori-dong, by NPC id. Where they walk, how they look and
 * what they do on the map stays in the NPC definitions; this is only who they are.
 * Names are written in Russian practical transcription and in Revised Romanization.
 * A test checks that every NPC has exactly one profile.
 */
export const CHARACTER_PROFILES: Readonly<Record<string, CharacterProfile>> = {
  'student-minjun': {
    nameKo: '김민준',
    nameLocalized: { ru: 'Ким Минджун', en: 'Kim Min-jun' },
    role: { ru: 'Студент-архитектор', en: 'Architecture student' },
    bio: {
      ru: 'Второкурсник архитектурного, который между парами зарисовывает витрины на улице Доториро. Знает все недорогие места для обеда в десяти минутах ходьбы.',
      en: 'A second-year architecture student who sketches the shopfronts on Dotori-ro between lectures. Knows every cheap lunch spot within a ten-minute walk.',
    },
  },
  'office-worker-seoyeon': {
    nameKo: '이서연',
    nameLocalized: { ru: 'Ли Соён', en: 'Lee Seo-yeon' },
    role: { ru: 'Маркетолог', en: 'Marketing manager' },
    bio: {
      ru: 'Каждое утро начинает с айс-американо на террасе кафе — даже в январе. Одной рукой отвечает на рабочие звонки, другой планирует следующее путешествие в одиночку.',
      en: 'Starts every morning with an iced americano on the cafe terrace, even in January. Takes work calls with one hand and plans her next solo trip with the other.',
    },
  },
  'regular-jihoon': {
    nameKo: '박지훈',
    nameLocalized: { ru: 'Пак Джихун', en: 'Park Ji-hoon' },
    role: { ru: 'Ночной разработчик', en: 'Night-shift developer' },
    bio: {
      ru: 'Живёт на треугольных кимпабах и акциях «1+1» из 7-Eleven. Поначалу молчалив, но с радостью составит рейтинг всех рамёнов на полке.',
      en: 'Lives on triangle kimbap and the 7-Eleven’s 1+1 deals. Quiet at first, but will happily rank every cup ramyeon on the shelf for you.',
    },
  },
  'ajumma-misook': {
    nameKo: '최미숙',
    nameLocalized: { ru: 'Чхве Мисук', en: 'Choi Mi-suk' },
    role: { ru: 'Завсегдатай рынка', en: 'Market regular' },
    bio: {
      ru: 'Знает, на каком прилавке самая свежая пекинская капуста и кто в квартале недавно обручился. Никогда не выходит из дома без угощения для встречных.',
      en: 'Knows which market stall has the freshest napa cabbage and who on the block just got engaged. Never leaves home without a snack to press into someone’s hand.',
    },
  },
  'schoolgirl-yuna': {
    nameKo: '정유나',
    nameLocalized: { ru: 'Чон Юна', en: 'Jung Yu-na' },
    role: { ru: 'Старшеклассница', en: 'High-school student' },
    bio: {
      ru: 'По дороге домой репетирует танцевальные каверы на K-pop перед витринами. Мечтает пройти прослушивание в трейни, пока мама не увидела её пробные экзамены.',
      en: 'Practises K-pop dance covers in shop-window reflections on the way home. Dreams of passing a trainee audition before her mum notices her mock-exam scores.',
    },
  },
  'grandpa-youngsoo': {
    nameKo: '한영수',
    nameLocalized: { ru: 'Хан Ёнсу', en: 'Han Young-su' },
    role: { ru: 'Учитель литературы на пенсии', en: 'Retired literature teacher' },
    bio: {
      ru: 'Тридцать пять лет преподавал корейскую литературу и до сих пор читает утреннюю газету от корки до корки на скамейке в парке. Мягко поправит, если вы ошибётесь с пробелами.',
      en: 'Taught Korean literature for thirty-five years and still reads the morning paper cover to cover on the park bench. Will gently correct your spacing.',
    },
  },
  'jogger-hyunwoo': {
    nameKo: '오현우',
    nameLocalized: { ru: 'О Хёну', en: 'Oh Hyun-woo' },
    role: { ru: 'Физиотерапевт', en: 'Physiotherapist' },
    bio: {
      ru: 'До открытия клиники нарезает круги по скверу, слушая подкасты на двойной скорости. Готовится к Сеульскому марафону и без спроса расскажет о своём темпе.',
      en: 'Runs laps of the pocket park before his clinic opens, podcasts at double speed. Training for the Seoul Marathon and shares his split times unprompted.',
    },
  },
  'mom-jieun': {
    nameKo: '윤지은',
    nameLocalized: { ru: 'Юн Джиын', en: 'Yoon Ji-eun' },
    role: { ru: 'Иллюстратор детских книг', en: 'Picture-book illustrator' },
    bio: {
      ru: 'Пока сын в детском саду, фотографирует гортензии для новой книжки с картинками. Ведёт общий чат квартала о потерянных зонтиках и лишних огурцах.',
      en: 'Photographs the hydrangeas for her next picture book while her son is at kindergarten. Runs the block’s group chat for lost umbrellas and spare cucumbers.',
    },
  },
  'tourist-alex': {
    nameKo: '송하준',
    nameLocalized: { ru: 'Сон Хаджун', en: 'Song Ha-jun' },
    role: { ru: 'Гость из Торонто', en: 'Visitor from Toronto' },
    bio: {
      ru: 'Родился в Сеуле, вырос в Торонто и вернулся впервые за двадцать лет с путеводителем, полным стикеров. Представляется Алексом и практикует корейский со всеми, кто готов слушать.',
      en: 'Born in Seoul, raised in Toronto, back for the first time in twenty years with a guidebook full of sticky notes. Goes by Alex and practises his Korean on anyone who will listen.',
    },
  },
  'grandma-soonja': {
    nameKo: '임순자',
    nameLocalized: { ru: 'Им Сунджа', en: 'Lim Sun-ja' },
    role: { ru: 'Старожил переулка', en: 'Lifelong resident' },
    bio: {
      ru: 'Пятьдесят лет живёт в одном и том же переулке и дважды в день подметает у порога. Готовит лучшее кимчи в квартале и ждёт, что вы вернётесь за добавкой.',
      en: 'Has lived on the same alley for fifty years and sweeps her doorstep twice a day. Makes the best kimchi on the block and expects you to come back for more.',
    },
  },
  'clerk-hyeonjin': {
    nameKo: '황현진',
    nameLocalized: { ru: 'Хван Хёнджин', en: 'Hwang Hyeon-jin' },
    role: { ru: 'Продавец 7-Eleven', en: '7-Eleven clerk' },
    bio: {
      ru: 'Держит ночную смену в квартальном 7-Eleven. Знает, какой рамён только что привезли, и без лишних слов подогреет кимпаб. В кассе всегда найдётся мелочь на автобус.',
      en: 'Works the night shift at the neighbourhood 7-Eleven. Knows which ramyeon just came in and will heat a kimbap without being asked. Always has bus change in the till.',
    },
  },
  'receptionist-minho': {
    nameKo: '이민호',
    nameLocalized: { ru: 'Ли Минхо', en: 'Lee Min-ho' },
    role: { ru: 'Администратор отеля', en: 'Hotel receptionist' },
    bio: {
      ru: 'Встречает гостей за стойкой городского отеля. Помнит, кто просил тихий номер, и всегда найдёт запасной ключ-карту, не повышая голоса.',
      en: 'Meets guests at the desk of the neighbourhood hotel. Remembers who asked for a quiet room and can always find a spare key card without raising his voice.',
    },
  },
  'barista-jiseong': {
    nameKo: '한지성',
    nameLocalized: { ru: 'Хан Джисон', en: 'Han Ji-seong' },
    role: { ru: 'Бариста кафе', en: 'Cafe barista' },
    bio: {
      ru: 'Заваривает фильтр-кофе и эспрессо в уютном угловом кафе квартала. Помнит любимый напиток каждого соседа и всегда рад спокойно помочь с первым заказом по-корейски.',
      en: 'Brews pour-overs and espresso at the neighbourhood corner cafe. Remembers every regular’s favourite drink and is always happy to walk you through your first order in Korean.',
    },
  },
};
