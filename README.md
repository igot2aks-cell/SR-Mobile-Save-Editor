# SRML World 0.7.0

Ветка `srml-world-next` продолжает редактор 0.3.2 для Slime Rancher Mobile 1.1.1103 на основе SRML Game Tools.

[Инструкция](docs/USER_GUIDE_RU.md) · [Обновление и сборка](docs/UPDATES.md) · [Проверка на телефоне](docs/PHONE_CHECK.md) · [Журнал](PROGRESS.md)

## Установка

Оставьте 0.3.2 и её данные на телефоне. Подписанная версия 0.7.0 устанавливается рядом. Следующие обновления требуют тот же пакет `com.srmlmobile.saveeditor.world`, тот же сертификат и больший код версии. Тестовые APK GitHub Actions используют временную подпись. Перед изменениями закройте игру и сохраните независимую копию.

- Android 7.0 и новее. Для прямого доступа к игре запустите Shizuku и выдайте разрешение. Отдельная копия файла открывается через системный диалог без Shizuku.
- Редактирование игрока, вакпака, ресурсов, рынка, [участков](docs/FARM.md), [карта и поиск](docs/ATLAS.md), пресеты, сравнение файлов, статистика, групповые правки и локальная история копий. Сохранены классический редактор, темы AMOLED, светлая и тёмная, выбор акцента.
- Строительство с нуля не подтверждено. Изменения вида слаймов и экспериментальные телепорты требуют проверки в игре.

## Build from source

Use JDK 17, Android SDK 35 and Gradle 8.9. Check out `srml-world-next`, restore UI resources according to [UPDATES.md](docs/UPDATES.md) and run `gradle assembleDebug` for a test build. The output is `app/build/outputs/apk/debug/app-debug.apk`.

The [Android 15 workflow](.github/workflows/world.yml) tests the editor and an in-place upgrade with a temporary key. It downloads UI resources and a public fixture from the original development repository. Keep personal saves, backups and private signing files outside the checkout.

## License

The application source code and project files are available under the MIT License. See [LICENSE](LICENSE).

## Disclaimer

SRML Game Tools is an independent community project. It is not affiliated with, endorsed by, or officially supported by Monomi Park or Playdigious. Slime Rancher is a trademark of its respective owner. Use save-editing features at your own discretion and keep backups of important saves.
