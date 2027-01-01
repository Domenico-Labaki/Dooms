# Axis 0.1-b1 — Spindle (Beta)

**Axis 0.1-b1** puts the tabs and bookmarks for each Space together in a compact sidebar on Windows, Linux and macOS.

## Highlights

- **Spaces** — Switch between classes and projects with the icons at the foot of the sidebar.
- **Bookmarks** — Drag tabs into folders and move bookmarks back to the root.
- **Assistant** — Compare text from two selected tabs. Review the exact excerpts before sharing them once.
- **Identity** — Create a Space with an isolated profile to open it in a separate window.

![Spindle](https://raw.githubusercontent.com/Domenico-Labaki/axis/axis/beta/assets/icons/axis-128.png)

## Downloads

- **Windows x64** · Choose `axis-v0.1.0-beta.1-windows-x64-setup.exe` or extract the portable ZIP. Both require Edge WebView2 and are unsigned.
- **Linux** · Choose the AppImage or .deb for x86_64 (amd64) or ARM64 (aarch64). Built on Ubuntu 24.04 with WebKitGTK 4.1.
- **macOS** · Drag Axis from the universal DMG or ZIP to Applications. Supports Intel and Apple Silicon. The app is ad hoc signed and unnotarized. macOS may block launch.

## Installation and verification

[Verify the checksums and build provenance](https://github.com/Domenico-Labaki/axis/blob/axis/beta/benchmarks/AXIS.md#verify-the-github-packages) before installation. On Linux, run `chmod +x Axis-*.AppImage` on your chosen download or install its matching Debian package with `sudo apt install ./axis-*.deb`. Windows may show an unknown publisher warning. No paid platform signing is included.

![Axis sidebar and assistant](https://raw.githubusercontent.com/Domenico-Labaki/axis/axis/beta/assets/axis-windows.png)

## Known limitations

Use a test profile and back up your data. Media controls load on demand and depend on site and engine support. Linux and macOS isolation are experimental. Mac isolation requires macOS 14 or newer. The optional external agent bridge supports one-time text selection. Prefer manual updates during beta. Experimental one-click updates require an authenticated GitHub CLI and a supported writable installation. Full Chrome Web Store compatibility is outside this beta.

Built on [Gunwale](https://github.com/Hansolox80/gunwale) under the MIT license.

<!-- pt-BR
**Axis 0.1-b1** reúne abas e favoritos em espaços de trabalho.

- **Espaços** — Use os ícones na parte inferior da barra lateral para trocar de espaço.
- **Favoritos** — Expanda as pastas na lista e escolha os ícones.
- **Assistente** — Confira o texto selecionado antes de compartilhar.
-->

<!-- fr
**Axis 0.1-b1** regroupe les onglets et les favoris de chaque espace.

- **Espaces** — Changez d’espace avec les icônes en bas de la barre latérale.
- **Favoris** — Dépliez les dossiers dans la liste et choisissez leurs icônes.
- **Assistant** — Vérifiez le texte sélectionné avant de le partager.
-->

<!-- ru
**Axis 0.1-b1** объединяет вкладки и закладки каждого рабочего пространства.

- **Пространства** — Переключайтесь с помощью значков внизу боковой панели.
- **Закладки** — Раскрывайте папки в списке и выбирайте для них значки.
- **Ассистент** — Проверьте выделенный текст перед отправкой.
-->
