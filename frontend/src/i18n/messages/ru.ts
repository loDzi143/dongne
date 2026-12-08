import { pluralRu } from '@/i18n/language';

import type { Messages } from './en';

/** Русские тексты интерфейса — язык по умолчанию. */
export const ru: Messages = {
  district: 'Доторидон',
  comingSoon: 'Скоро',
  language: 'Язык',
  theme: 'Тема',
  themeLight: 'Светлая',
  themeDark: 'Тёмная',
  panel: {
    label: 'Район',
    sections: 'Разделы панели',
    open: 'Открыть панель',
    collapse: 'Свернуть панель',
    expand: 'Развернуть панель',
    close: 'Закрыть',
  },
  places: {
    title: 'Места',
    subtitle: (count, district) =>
      `${String(count)} ${pluralRu(count, ['место', 'места', 'мест'])} в районе ${district}`,
    enter: 'Войти',
    enterLabel: (place) => `Войти: ${place}`,
    exit: 'Выйти',
    exitLabel: (place) => `Выйти: ${place}`,
    here: 'Вы здесь',
    backToTown: 'Выйти в город',
    currentLocation: 'Текущая локация',
    note: 'Кафе уже открыто — заходите внутрь. Остальные двери откроются совсем скоро.',
  },
  characters: {
    title: 'Соседи',
    subtitle: (count, district) =>
      `${String(count)} ${pluralRu(count, ['житель', 'жителя', 'жителей'])} района ${district}`,
    talk: 'Поговорить',
    talkLabel: (name) => `Поговорить: ${name}`,
    note: 'Все соседи гуляют по карте. Разговоры на корейском появятся совсем скоро.',
  },
  profile: {
    title: 'Профиль',
    heading: 'Ваше место в районе',
    text: 'Здесь соберутся выученные слова и соседи, с которыми вы познакомитесь.',
  },
  map: {
    label: 'Карта района',
    loading: 'Район просыпается',
    unsupportedTitle: 'Этот браузер не может нарисовать город',
    unsupportedText:
      'Включите аппаратное ускорение или откройте Dongne в свежей версии Chrome, Safari или Firefox.',
    hint: 'WASD или стрелки — идти, клик по карте — подойти. Перетаскивание — обзор, колесо — масштаб.',
    controls: 'Управление картой',
    joystick: 'Управление персонажем',
    zoomLevel: 'Масштаб',
    zoomIn: 'Приблизить',
    zoomOut: 'Отдалить',
    recenter: 'Вернуться к центру',
    grid: 'Сетка тайлов',
    description: {
      title: (district) => `Карта района ${district}.`,
      places: (places) => `Места: ${places}.`,
      controls: 'WASD и стрелки — идти, клик по карте — перемещение, плюс и минус — масштаб.',
    },
  },
  notFound: {
    sign: 'Тупик',
    title: 'Этой улицы нет на карте',
    text: 'Возможно, в адресе опечатка или это место ещё не построено.',
    back: 'Вернуться в город',
  },
  error: {
    sign: 'Идёт ремонт',
    title: 'При отрисовке экрана что-то сломалось',
    text: 'Обычно помогает перезагрузка.',
    reload: 'Перезагрузить Dongne',
  },
};
