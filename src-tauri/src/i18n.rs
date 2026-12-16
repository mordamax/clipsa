// Backend UI strings and language resolution.

use serde::Serialize;

use crate::error::ClipsaError;

/// Concrete UI language after resolving [`crate::settings::Language::System`].
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum ResolvedLanguage {
    En,
    Uk,
}

pub struct TrayStrings {
    pub open: &'static str,
    pub picker: &'static str,
    pub pause_monitoring: &'static str,
    pub resume_monitoring: &'static str,
    pub settings: &'static str,
    #[cfg(feature = "self-update")]
    pub check_updates: &'static str,
    pub quit: &'static str,
}

#[cfg(target_os = "macos")]
pub struct AppMenuStrings {
    pub about: &'static str,
    pub services: &'static str,
    pub hide: &'static str,
    pub hide_others: &'static str,
    pub show_all: &'static str,
    pub quit: &'static str,
    pub edit: &'static str,
    pub undo: &'static str,
    pub redo: &'static str,
    pub cut: &'static str,
    pub copy: &'static str,
    pub paste: &'static str,
    pub select_all: &'static str,
    pub window: &'static str,
    pub minimize: &'static str,
    pub close: &'static str,
}

pub struct KeyErrorStrings {
    pub title: &'static str,
    pub retry: &'static str,
    pub quit: &'static str,
}

pub struct Strings {
    pub lang: ResolvedLanguage,
    pub tray: TrayStrings,
    #[cfg(target_os = "macos")]
    pub app_menu: AppMenuStrings,
    pub key_error: KeyErrorStrings,
    pub auth_enable_lock: &'static str,
    pub auth_unlock: &'static str,
    #[cfg(feature = "self-update")]
    pub updater_title: &'static str,
}

impl Strings {
    pub fn key_error_message(&self, error: &ClipsaError) -> String {
        match (error, self.lang) {
            (ClipsaError::KeyManagement(detail), ResolvedLanguage::En) => format!(
                "Clipsa could not access its encryption key in the system keychain, \
                 so it can't open your history. Nothing has been changed or deleted.\n\n\
                 Click Try Again, then choose \"Always Allow\" if macOS asks for \
                 keychain access.\n\nDetails: {detail}"
            ),
            (ClipsaError::KeyManagement(detail), ResolvedLanguage::Uk) => format!(
                "Clipsa не вдалося отримати доступ до ключа шифрування в системному сховищі ключів, \
                 тому історію неможливо відкрити. Нічого не змінено та не видалено.\n\n\
                 Натисніть «Спробувати ще раз» і виберіть «Завжди дозволяти», якщо macOS запитає \
                 доступ до в'язки ключів.\n\nДеталі: {detail}"
            ),
            (other, ResolvedLanguage::En) => format!("{other}"),
            (other, ResolvedLanguage::Uk) => format!(
                "Clipsa не вдалося відкрити вашу історію.\n\nДеталі: {other}"
            ),
        }
    }
}

const EN: Strings = Strings {
    lang: ResolvedLanguage::En,
    tray: TrayStrings {
        open: "Open Clipsa",
        picker: "Quick picker",
        pause_monitoring: "Pause monitoring",
        resume_monitoring: "Resume monitoring",
        settings: "Settings…",
        #[cfg(feature = "self-update")]
        check_updates: "Check for Updates…",
        quit: "Quit Clipsa",
    },
    #[cfg(target_os = "macos")]
    app_menu: AppMenuStrings {
        about: "About Clipsa",
        services: "Services",
        hide: "Hide Clipsa",
        hide_others: "Hide Others",
        show_all: "Show All",
        quit: "Quit Clipsa",
        edit: "Edit",
        undo: "Undo",
        redo: "Redo",
        cut: "Cut",
        copy: "Copy",
        paste: "Paste",
        select_all: "Select All",
        window: "Window",
        minimize: "Minimize",
        close: "Close",
    },
    key_error: KeyErrorStrings {
        title: "Clipsa could not open your history",
        retry: "Try Again",
        quit: "Quit",
    },
    auth_enable_lock: "turn on the Clipsa app lock",
    auth_unlock: "unlock your clipboard history",
    #[cfg(feature = "self-update")]
    updater_title: "Software Update",
};

const UK: Strings = Strings {
    lang: ResolvedLanguage::Uk,
    tray: TrayStrings {
        open: "Відкрити Clipsa",
        picker: "Швидкий вибір",
        pause_monitoring: "Призупинити відстеження",
        resume_monitoring: "Відновити відстеження",
        settings: "Налаштування…",
        #[cfg(feature = "self-update")]
        check_updates: "Перевірити оновлення…",
        quit: "Вийти з Clipsa",
    },
    #[cfg(target_os = "macos")]
    app_menu: AppMenuStrings {
        about: "Про Clipsa",
        services: "Служби",
        hide: "Сховати Clipsa",
        hide_others: "Сховати інші",
        show_all: "Показати всі",
        quit: "Вийти з Clipsa",
        edit: "Редагування",
        undo: "Скасувати",
        redo: "Повторити",
        cut: "Вирізати",
        copy: "Копіювати",
        paste: "Вставити",
        select_all: "Вибрати все",
        window: "Вікно",
        minimize: "Згорнути",
        close: "Закрити",
    },
    key_error: KeyErrorStrings {
        title: "Clipsa не вдалося відкрити вашу історію",
        retry: "Спробувати ще раз",
        quit: "Вийти",
    },
    auth_enable_lock: "увімкнути блокування Clipsa",
    auth_unlock: "розблокувати історію буфера обміну",
    #[cfg(feature = "self-update")]
    updater_title: "Оновлення програми",
};

pub fn strings(lang: ResolvedLanguage) -> &'static Strings {
    match lang {
        ResolvedLanguage::En => &EN,
        ResolvedLanguage::Uk => &UK,
    }
}
