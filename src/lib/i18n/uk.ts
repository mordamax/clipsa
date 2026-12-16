import type { Messages } from './en.ts';

export function pluralUk(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(Math.trunc(n));
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

export const uk: Messages = {
  meta: {
    nativeName: 'Українська',
    locale: 'uk-UA',
    byteUnits: ['Б', 'КБ', 'МБ', 'ГБ']
  },
  common: {
    appName: 'Clipsa',
    cancel: 'Скасувати',
    confirm: 'Підтвердити',
    save: 'Зберегти',
    saving: 'Збереження…',
    close: 'Закрити',
    dismiss: 'Закрити',
    delete: 'Видалити',
    copy: 'Копіювати',
    copied: 'Скопійовано',
    paste: 'Вставити',
    filter: 'Фільтр',
    loading: 'Завантаження…',
    retry: 'Повторити',
    tryAgain: 'Спробувати ще раз',
    ok: 'Гаразд',
    open: 'Відкрити',
    add: 'Додати',
    edit: 'Редагувати',
    rename: 'Перейменувати',
    pin: 'Закріпити',
    unpin: 'Відкріпити',
    pinned: 'Закріплено',
    saved: 'Збережено',
    back: 'Назад',
    continue: 'Далі',
    optional: '(необов’язково)',
    itemsCount: (n: number) => `${n.toLocaleString('uk-UA')} ${pluralUk(n, 'елемент', 'елементи', 'елементів')}`,
    itemsNoun: (n: number) => pluralUk(n, 'елемент', 'елементи', 'елементів'),
    linesCount: (n: number) => `${n.toLocaleString('uk-UA')} ${pluralUk(n, 'рядок', 'рядки', 'рядків')}`,
    filesCount: (n: number) => `${n.toLocaleString('uk-UA')} ${pluralUk(n, 'файл', 'файли', 'файлів')}`,
    charsCount: (n: number) => `${n >= 300 ? '300+' : n} симв.`,
    minutesLabel: (n: number) =>
      n === 0 ? 'Одразу після приховування' : `${n} ${pluralUk(n, 'хвилину', 'хвилини', 'хвилин')}`
  },
  contentType: {
    all: 'Усі',
    text: 'Текст',
    html: 'Форматований текст',
    htmlChip: 'Формат',
    image: 'Зображення',
    imageChip: 'Зображення',
    files: 'Файли',
    pinnedChip: 'Закріплені'
  },
  shell: {
    subtitle: 'Історія буфера',
    mainNavLabel: 'Головне меню',
    history: 'Історія',
    pinned: 'Закріплені',
    settings: 'Налаштування',
    settingsSectionsLabel: 'Розділи налаштувань',
    monitoring: 'Відстежується',
    paused: 'Призупинено',
    monitoringOnDesc: 'Нові копії зберігаються.',
    monitoringOffDesc: 'Нові копії не зберігаються.',
    encryptedOnDevice: 'Зашифровано на пристрої',
    encryptedSuffix: 'зашифровано',
    lockClipsa: 'Заблокувати Clipsa'
  },
  sections: {
    general: 'Загальні',
    privacy: 'Запис і приватність',
    retention: 'Зберігання',
    appearance: 'Вигляд',
    shortcuts: 'Клавіші',
    updates: 'Оновлення',
    about: 'Про програму'
  },
  sectionInfo: {
    general: 'Мова, перехоплення, копіювання та запуск.',
    privacy: 'Що зберігається і хто має доступ.',
    retention: 'Скільки часу історія зберігається на пристрої.',
    appearance: 'Тема оформлення та щільність списку.',
    shortcuts: 'Відкривайте швидкий вибір звідусіль і керуйте з клавіатури.',
    updates: 'Отримуйте нові версії з GitHub Releases.',
    about: 'Версія, посилання та скидання.'
  },
  history: {
    pageTitlePinned: 'Закріплені – Clipsa',
    pageTitleHistory: 'Clipsa',
    pinnedSubtitle: 'Зберігаються завжди й не видаляються. Тут також живуть фрагменти.',
    historySubtitleFallback: 'Усе, що ви копіюєте',
    newSnippet: 'Новий фрагмент',
    clearHistoryEllipsis: 'Очистити історію…',
    pausedBanner: 'Відстеження призупинено — нові копії не зберігаються.',
    resume: 'Відновити',
    pinnedListAria: 'Закріплені елементи',
    historyListAria: 'Історія буфера обміну',
    clickToCopy: 'Натисніть, щоб скопіювати',
    loadMore: 'Завантажити ще',
    showingOf: (shown: number, total: number) =>
      `Показано ${shown.toLocaleString('uk-UA')} із ${total.toLocaleString('uk-UA')}`,
    noMatchesTitle: 'Нічого не знайдено',
    noMatchesDesc: 'Спробуйте інший запит або фільтр типу.',
    noPinnedTitle: 'Немає закріплених елементів',
    noPinnedDesc: 'Закріплюйте елементи в Історії, щоб зберігати їх назавжди, або створіть частий фрагмент.',
    noHistoryTitle: 'Історія буфера поки порожня',
    noHistoryDesc: 'Скопіюйте що-небудь, і воно з’явиться тут.',
    quickPickerTipBefore: 'Натисніть',
    quickPickerTipAfter: 'будь-де, щоб відкрити швидкий вибір.',
    selectedItemAria: 'Вибраний елемент',
    unreadableItem: 'Нечитабельний елемент',
    copyAsPlainText: 'Копіювати як простий текст',
    copyWithFormatting: 'Копіювати з форматуванням',
    copyToClipboard: 'Копіювати в буфер обміну',
    copiedAsPlainText: 'Скопійовано як простий текст',
    copiedWithFormatting: 'Скопійовано з форматуванням',
    itemMissing: 'Цей елемент більше не існує.',
    snippetCreated: 'Фрагмент створено',
    historyCleared: 'Історію очищено',
    newSnippetModalTitle: 'Новий фрагмент',
    newSnippetModalDesc:
      'Закріплений текст, який можна вставляти зі швидкого вибору. Він не видаляється автоочищенням чи очищенням історії.',
    createSnippet: 'Створити фрагмент',
    clearConfirmTitle: 'Очистити історію?',
    clearConfirmMessage: 'Усі незакріплені елементи буде видалено назавжди. Закріплені елементи та фрагменти залишаться.',
    clearConfirmButton: 'Очистити історію'
  },
  search: {
    placeholder: 'Пошук в історії буфера…',
    ariaLabel: 'Пошук в історії буфера обміну',
    clearSearch: 'Очистити пошук',
    filterByType: 'Фільтрувати за типом'
  },
  preview: {
    ariaLabel: 'Попередній перегляд',
    couldNotDecrypt: 'Не вдалося розшифрувати',
    couldNotDecryptDesc: 'Цей елемент зашифровано іншим ключем, тому його неможливо прочитати. Ви можете видалити його.',
    encryptedDifferentKey: 'Зашифровано іншим ключем',
    empty: '(порожньо)',
    type: 'Тип',
    characters: 'Символів',
    words: 'Слів',
    dimensions: 'Розміри',
    files: 'Файлів',
    size: 'Розмір',
    firstCopied: 'Вперше скопійовано',
    lastUsed: 'Востаннє використано',
    image: 'Зображення'
  },
  snippetEditor: {
    name: 'Назва',
    namePlaceholderText: 'напр., Підпис для листів',
    namePlaceholderOther: 'Назвіть цей елемент',
    text: 'Текст',
    textPlaceholder: 'Текст фрагмента',
    saveHint: 'зберегти',
    cancelHint: 'скасувати',
    enterLabel: (modKey: string) => `${modKey} Enter`,
    escapeLabel: 'Escape'
  },
  picker: {
    openClipsa: 'Відкрити Clipsa',
    openClipsaWithKey: (modKey: string) => `Відкрити Clipsa (${modKey}O)`,
    settings: 'Налаштування',
    settingsWithKey: (modKey: string) => `Налаштування (${modKey},)`,
    nothingCopiedTitle: 'Поки нічого не скопійовано',
    nothingCopiedDesc: 'Скопіюйте щось у будь-якій програмі, і воно з’явиться тут.',
    tryAnotherSearch: 'Спробуйте інший запит',
    pressTabHint: ' або натисніть Tab для іншого фільтра',
    noItemSelected: 'Елемент не вибрано',
    thenPaste: 'потім ⌘V',
    formatted: 'З форматом',
    plainText: 'Простий текст',
    enterLabel: 'Enter',
    shiftEnterLabel: 'Shift Enter',
    tabLabel: 'Tab',
    escapeLabel: 'Escape',
    modCLabel: (modKey: string) => `${modKey} C`
  },
  lock: {
    eyebrow: 'Блокування приватності',
    title: 'Clipsa заблоковано',
    hintMac: 'Використайте Touch ID або пароль входу, щоб переглянути історію буфера обміну.',
    hintWin: 'Використайте Windows Hello, щоб переглянути історію буфера обміну.',
    hintOther: 'Підтвердьте особу, щоб переглянути історію буфера обміну.',
    waiting: 'Очікування підтвердження…',
    unlockWith: (method: string) => `Розблокувати через ${method}`,
    unlock: 'Розблокувати',
    unlockHint: 'розблокувати',
    closeHint: 'закрити',
    methodMac: 'Touch ID'
  },
  settings: {
    pageTitle: (sectionLabel: string) => `${sectionLabel} – Налаштування Clipsa`,
    eyebrow: 'Налаштування',
    savedBadge: 'Збережено',
    loadError: (msg: string) => `Не вдалося завантажити налаштування: ${msg}`,
    loading: 'Завантаження налаштувань…',
    enterWholeNumber: 'Введіть ціле число.',
    alreadyExcluded: (app: string) => `${app} уже у списку виключень.`,
    resetToast: 'Налаштування скинуто до типових',
    groups: {
      language: 'Мова',
      clipboard: 'Буфер обміну',
      permissions: 'Дозволи',
      capture: 'Захоплення',
      privacyLock: 'Блокування приватності',
      quickPickerKeys: 'У швидкому виборі',
      windowKeys: 'У цьому вікні',
      links: 'Посилання',
      reset: 'Скидання'
    },
    language: {
      label: 'Мова інтерфейсу',
      description: 'Оберіть мову, якою відображається інтерфейс Clipsa.',
      system: 'Системна'
    },
    general: {
      enableMonitoring: 'Відстежувати буфер обміну',
      enableMonitoringDesc: 'Зберігати все, що ви копіюєте. Також можна призупинити з бічної панелі або значка в треї.',
      pastePlainText: 'Вставляти як простий текст',
      pastePlainTextDesc: 'Прибирати форматування з тексту. Утримуйте ⇧ у швидкому виборі, щоб зробити навпаки.',
      launchAtLogin: 'Запускати під час входу',
      launchAtLoginDesc: 'Запускати Clipsa у рядку меню чи треї після входу в систему.',
      accessibility: 'Доступність',
      granted: 'Надано',
      notGranted: 'Не надано',
      accessibilityDesc:
        'Потрібен для прямої вставки в попередню програму після натискання Enter у швидкому виборі. Без нього елемент лише копіюється, і вставляти потрібно вручну.',
      accessibilityDenied:
        'Увімкніть Clipsa у Системних параметрах → Приватність і безпека → Доступність, а потім поверніться сюди.',
      grantAccess: 'Надати доступ',
      recheck: 'Перевірити ще раз'
    },
    privacy: {
      ignorePasswords: 'Ігнорувати паролі',
      ignorePasswordsDesc: 'Пропускати копії, які менеджери паролів позначають як приховані або тимчасові.',
      ignorePasswordsLinuxDesc: 'Недоступно на Linux: Clipsa не визначає там копії з менеджерів паролів.',
      captureImages: 'Зберігати зображення',
      captureImagesDesc: 'Зберігати скопійовані зображення (у форматі PNG).',
      excludedApps: 'Виключені програми',
      excludedAppsMacBefore: 'Нічого не зберігається, доки активна одна з цих програм. Вкажіть ідентифікатор пакета (напр.,',
      excludedAppsWinBefore: 'Нічого не зберігається, доки активна одна з цих програм. Вкажіть ім’я виконуваного файлу (напр.,',
      excludedAppsAfter: ').',
      excludedAppsLinuxDesc: 'Недоступно на Linux: Clipsa не може визначити там активну програму.',
      removeApp: (app: string) => `Вилучити ${app}`,
      appLockWin: 'Вимагати Windows Hello для відкриття Clipsa',
      appLockOther: 'Вимагати Touch ID або пароль для відкриття Clipsa',
      appLockSupportedDesc:
        'Приховує історію та швидкий вибір до підтвердження особи. Під час увімкнення система попросить підтвердження.',
      appLockWinUnsupported:
        'Недоступно: налаштуйте Windows Hello (PIN-код, обличчя чи відбиток) у Параметрах Windows → Облікові записи → Варіанти входу, а потім перезапустіть Clipsa.',
      appLockOtherUnsupported:
        'Недоступно в цій системі: Clipsa не може запитувати тут Touch ID, пароль чи Windows Hello.',
      lockAfter: 'Блокувати через',
      lockAfterDesc: 'Час після приховування всіх вікон Clipsa до повторного блокування.'
    },
    retention: {
      maxItems: 'Максимум елементів',
      maxItemsDesc: 'Найдавніше використані елементи видаляються після перевищення ліміту (10–100 000). Закріплені не видаляються.',
      autoCleanupDays: 'Видаляти елементи, старші за',
      autoCleanupDaysDesc: 'У днях. 0 зберігає елементи безстроково (у межах ліміту вище).',
      daysUnit: 'дн.',
      currentlyStoredBefore: 'Зараз збережено:',
      currentlyStoredAfter: ', зашифровано на цьому пристрої.'
    },
    appearance: {
      theme: 'Тема',
      themeDesc: '«Системна» відповідає світлій або темній темі ОС.',
      themes: {
        system: 'Системна',
        light: 'Світла',
        dark: 'Темна'
      },
      compactMode: 'Компактний список',
      compactModeDesc: 'Показувати по одному рядку на елемент.',
      showTimestamps: 'Показувати час',
      showTimestampsDesc: 'Показувати, коли кожен елемент використовувався востаннє.',
      itemsPerPage: 'Елементів на сторінці',
      itemsPerPageDesc: 'Скільки елементів завантажує «Завантажити ще» (10–200).'
    },
    shortcuts: {
      globalHotkey: 'Комбінація швидкого вибору',
      globalHotkeyBefore: 'Відкриває швидкий вибір з будь-якої програми, напр.,',
      globalHotkeyOr: 'або',
      globalHotkeyAfter: '. Залиште порожнім, щоб вимкнути.',
      disabledPlaceholder: 'Вимкнено',
      shortcutPreview: 'Комбінація',
      off: 'Вимкнено',
      keyType: 'Введення',
      keyTypeDesc: 'Фільтрувати за текстом',
      keyMoveSelection: 'Переміщувати вибір',
      keyPaste: 'Вставити в попередню програму',
      keyCopyThenV: 'Копіювати, потім натисніть ⌘V для вставки',
      keyPasteFormatted: 'Вставити з форматуванням',
      keyPastePlain: 'Вставити як простий текст',
      keyPasteNth: 'Вставити один із перших дев’яти елементів',
      keyCopyNth: 'Копіювати один із перших дев’яти елементів',
      keyCopyWithoutPaste: 'Копіювати без вставки',
      keyNextFilter: 'Наступний фільтр типу (⇧ Tab: попередній)',
      keyClose: 'Закрити',
      keyClick: 'Клік',
      keyClickDesc: 'Копіювати елемент і показати деталі',
      keyMoveList: 'Переміщуватися списком',
      keySearch: 'Пошук'
    },
    updates: {
      checkForUpdates: 'Автоматично перевіряти оновлення',
      checkForUpdatesDesc:
        'Перевіряє нову версію на GitHub Releases під час запуску та раз на день. Це єдиний мережевий запит Clipsa.',
      autoInstallUpdates: 'Автоматично завантажувати та встановлювати оновлення',
      autoInstallWinDesc: 'Встановлює нові версії у фоні без запиту. Для завершення Clipsa перезапуститься.',
      autoInstallOtherDesc:
        'Встановлює нові версії у фоні без запиту; вони застосуються під час наступного запуску Clipsa.',
      checkNow: 'Перевірити оновлення…',
      currentVersion: (version: string) => `У вас встановлено Clipsa ${version}.`
    },
    about: {
      version: (version: string) => (version ? `Версія ${version}` : 'Версія …'),
      macAppStore: 'Mac App Store',
      directDownload: 'Пряме завантаження',
      tagline: 'Приватний менеджер буфера обміну. Історія шифрується на цьому пристрої і ніколи його не покидає.',
      website: 'Вебсайт',
      sourceCode: 'Вихідний код',
      privacyPolicy: 'Політика конфіденційності',
      openAria: (label: string) => `Відкрити «${label}» у браузері`,
      starText: 'Якщо Clipsa вам корисна, зірочка на GitHub допоможе іншим її знайти.',
      starButton: 'Зірочка на GitHub',
      starAria: 'Поставити зірочку Clipsa на GitHub у браузері',
      resetLabel: 'Скинути до типових',
      resetDesc: 'Повертає всі налаштування до типових значень. Історія буфера та закріплені елементи не зміняться.',
      resetButton: 'Скинути…',
      resetConfirmTitle: 'Скинути всі налаштування?',
      resetConfirmMessage:
        'Усі налаштування повернуться до типових значень, зокрема гаряча клавіша, зберігання та блокування приватності. Історія та закріплені елементи збережуться.',
      resetConfirmButton: 'Скинути все'
    }
  },
  onboarding: {
    sectionAria: 'Ласкаво просимо до Clipsa',
    progressAria: 'Прогрес',
    stepOf: (step: number, total: number) => `Крок ${step} із ${total}`,
    step0Eyebrow: 'Вітаємо',
    step0Title: 'Ваш буфер обміну — завжди під рукою.',
    step0Desc: 'Clipsa зберігає приватну історію всього, що ви копіюєте, щоб ви могли знайти це знову і вставити будь-де.',
    points: [
      {
        title: 'Залишається на пристрої',
        text: 'Історія шифрується ключем із системного сховища ключів. Нічого не надсилається в мережу.'
      },
      {
        title: 'Пропускає секрети',
        text: 'Копії, які менеджери паролів позначають як приховані, ніколи не зберігаються.'
      },
      {
        title: 'Ви керуєте',
        text: 'Призупиняйте запис у будь-який момент, виключайте програми й налаштовуйте термін зберігання.'
      }
    ],
    step1Eyebrow: 'Швидкий вибір',
    step1Title: 'Одна комбінація — у будь-якій програмі.',
    step1WithHotkey: 'Натисніть її будь-де, щоб відкрити швидкий вибір. Вводьте текст для фільтрації і вставляйте з клавіатури.',
    step1NoHotkey: 'Гарячу клавішу швидкого вибору вимкнено. Її можна задати в Налаштуваннях → Клавіші.',
    keyShiftKeep: 'Зберігати форматування',
    keyShiftPlain: 'Як простий текст',
    modOneToNineLabel: (modKey: string) => `${modKey} від 1 до 9`,
    trayNote: 'Clipsa продовжує працювати в рядку меню чи системному треї після закриття вікна.',
    step2Eyebrow: 'Налаштування',
    step2Title: 'Декілька параметрів.',
    accessibilityTitle: 'Пряма вставка зі швидкого вибору',
    accessibilityOptional: '(необов’язково)',
    accessibilityDesc:
      'macOS має дозволити Clipsa доступність, щоб вставляти в попередню програму. Без цього елемент лише копіюється, і ви натискаєте ⌘V самостійно.',
    accessibilityGranted: 'Доступність дозволено',
    allowAccessibility: 'Дозволити доступність…',
    updatesLegend: 'Автоматично перевіряти оновлення?',
    updatesDesc:
      'Це єдина причина, з якої Clipsa виходить в інтернет: під час запуску та раз на добу запитує GitHub про нову версію. GitHub бачить лише звичайний вебзапит із вашої IP-адреси; вміст буфера та налаштування не передаються. Змінити це можна пізніше в Налаштуваннях.',
    updateYes: 'Так, перевіряти автоматично',
    updateNo: 'Ні, перевірятиму вручну',
    step3Eyebrow: 'Шифрування',
    step3Title: 'Ваша історія захищена вашим ключем.',
    step3Intro: 'Перед початком збереження Clipsa створює секретний ключ, яким шифрує кожен елемент.',
    step3KeyAppStore: 'Ключ зберігається у в’язці ключів Mac, де його може читати лише Clipsa.',
    step3KeyMac: 'Ключ зберігається у в’язці ключів вашого Mac.',
    step3KeyWin: 'Ключ зберігається в Диспетчері облікових даних Windows.',
    step3KeyLinux: 'Ключ зберігається у вашому системному сховищі ключів.',
    step3NoUpload: 'Нічого не вивантажується.',
    step3MacBefore: 'macOS може запитати, чи може Clipsa використовувати ключ у в’язці ключів. Виберіть',
    step3MacAlwaysAllow: 'Завжди дозволяти',
    step3MacAfter: '; інакше macOS запитуватиме щоразу під час запуску Clipsa.',
    step3LinuxHint:
      'Система може попросити розблокувати сховище ключів або створити нове з паролем. Воно потрібне Clipsa для зберігання ключа.',
    step3Footer: 'Після цього кроку Clipsa почне зберігати скопійоване.',
    keyFailedText: 'Clipsa не вдалося налаштувати ключ, тому історія поки не зберігається. Нічого не збережено.',
    keyFailedMac: 'Якщо ви натиснули «Відмовити», натисніть «Спробувати ще раз» і виберіть «Завжди дозволяти».',
    detailsPrefix: 'Деталі:',
    settingUp: 'Налаштування…',
    tryAgain: 'Спробувати ще раз',
    createKeyAndStart: 'Створити ключ і почати',
    chooseUpdatesHint: 'Оберіть варіант перевірки оновлень, щоб продовжити.'
  },
  updater: {
    title: 'Оновлення програми',
    eyebrow: 'Оновлення програми',
    availableTitle: 'Доступна нова версія Clipsa!',
    availableDesc: (nextVersion: string, currentVersion: string) => ({
      before: 'Доступна Clipsa ',
      middle: ` — у вас встановлено ${currentVersion}. Бажаєте завантажити її зараз?`,
      version: nextVersion
    }),
    releaseNotes: 'Примітки до випуску',
    noReleaseNotes: 'Для цієї версії примітки до випуску не надано.',
    autoInstall: 'Автоматично завантажувати та встановлювати оновлення надалі',
    downloading: 'Завантаження…',
    installing: 'Встановлення…',
    updateFailed: (msg: string) => `Помилка оновлення: ${msg}`,
    skipVersion: 'Пропустити цю версію',
    remindLater: 'Нагадати пізніше',
    installUpdate: 'Встановити оновлення',
    checkingTitle: 'Перевірка оновлень…',
    upToDateTitle: 'У вас найновіша версія!',
    upToDateDesc: (version: string) => `Clipsa ${version} — найновіша версія.`,
    errorTitle: 'Не вдалося перевірити оновлення'
  },
  dates: {
    justNow: 'щойно',
    minutesAgo: (n: number) => `${n} хв тому`,
    hoursAgo: (n: number) => `${n} год тому`,
    daysAgo: (n: number) => `${n} дн тому`,
    today: 'Сьогодні',
    yesterday: 'Вчора',
    earlier: 'Раніше'
  },
  errors: {
    exact: {
      'Unknown error': 'Невідома помилка',
      'This item no longer exists': 'Цей елемент більше не існує',
      "Images can't be pasted as plain text": 'Зображення не можна вставити як простий текст',
      'A snippet needs some text': 'Фрагмент має містити текст',
      'Only text items can be edited': 'Можна редагувати лише текстові елементи',
      "The text can't be empty": 'Текст не може бути порожнім',
      "Your history isn't open yet: Clipsa is waiting for its encryption key.":
        'Історію ще не відкрито: Clipsa очікує на ключ шифрування.',
      'The keychain is locked until the Mac is unlocked':
        'В’язка ключів заблокована, доки Mac не розблоковано',
      'Pasting into other apps is not available in the App Store edition. Copy the item and press ⌘V.':
        'Вставка в інші програми недоступна у версії з App Store. Скопіюйте елемент і натисніть ⌘V.',
      "App lock isn't available on this device": 'Блокування програми недоступне на цьому пристрої',
      'App lock is not available on this platform': 'Блокування програми недоступне на цій платформі',
      'Authentication cancelled': 'Підтвердження скасовано',
      'Pasting needs accessibility permission': 'Для вставки потрібен дозвіл доступності',
      'Launch at login is unavailable': 'Автозапуск під час входу недоступний',
      'max_items must be between 10 and 100000': 'Значення має бути від 10 до 100 000',
      'auto_cleanup_days must be between 0 and 3650': 'Значення має бути від 0 до 3650',
      'items_per_page must be between 10 and 200': 'Значення має бути від 10 до 200',
      'lock_after_minutes must be between 0 and 1440': 'Значення має бути від 0 до 1440',
      'only update preferences can be changed here': 'Тут можна змінювати лише налаштування оновлень',
      'Clipsa is locked': 'Clipsa заблоковано'
    },
    prefixes: {
      'Invalid setting': 'Некоректне налаштування',
      'Clipboard error': 'Помилка буфера обміну',
      'Encryption error': 'Помилка шифрування',
      'Decryption error': 'Помилка розшифрування',
      'Key management error': 'Помилка керування ключами',
      'Database error': 'Помилка бази даних',
      'Storage error': 'Помилка сховища',
      'Platform error': 'Системна помилка'
    },
    invalidHotkey: (hotkey: string, reason: string) => `Некоректна гаряча клавіша «${hotkey}»: ${reason}`,
    hotkeyRegisterFailed: (hotkey: string, reason: string) =>
      `Не вдалося зареєструвати гарячу клавішу «${hotkey}»: ${reason}`,
    windowsHelloFailed: (code: string) => `Помилка перевірки Windows Hello (${code})`
  }
};
