# OTP — Orlando Trip Planner

Planejador inteligente para viagens em família a Orlando: Walt Disney World, Universal Orlando e Epic Universe (2025). Funciona offline, instala como app no celular (PWA) e pergunta tudo o que precisa saber sobre a sua família — não tem dados engessados de família nenhuma.

**Recursos**
- 100% bilíngue (Português BR + English) — escolha logo na primeira tela
- Onboarding em 8 passos: datas, grupo, perfis (idade/altura/preferências), parques, hotel, ingressos, refeições
- 4 parques Disney + 4 parques Universal (incluindo Epic Universe)
- Recomendações inteligentes de atrações por idade/altura/perfil
- Modo GPS automático: detecta em qual parque você está e prioriza atrações próximas
- Distribuição inteligente do roteiro pelos dias da viagem
- Funciona offline depois da primeira visita (Service Worker)
- Instalável na tela inicial do celular (sem App Store)

---

## Como publicar no GitHub Pages (gratuito)

Você vai ter o app rodando em algo como `https://SEU-USUARIO.github.io/orlandotrip/` em menos de 5 minutos.

### Passo 1 — Criar o repositório

1. Acesse https://github.com/new
2. Nome do repositório: `orlandotrip` (pode ser outro nome, mas vai aparecer na URL)
3. Marque como **Public** (Pages gratuito exige público)
4. **Não** marque "Add a README file" (você já tem este aqui)
5. Clique em **Create repository**

### Passo 2 — Subir os arquivos

Você tem duas opções:

**Opção A — Pelo navegador (mais simples):**
1. Na página do repositório recém-criado, clique em **uploading an existing file**
2. Arraste TODOS os arquivos desta pasta `orlandotrip/`:
   - `index.html`
   - `manifest.webmanifest`
   - `sw.js`
   - `icon-192.png`
   - `icon-512.png`
   - `README.md`
   - `_make_icons.py` (opcional, é só o script de gerar ícones)
3. Escreva uma mensagem de commit (ex.: "primeira versão") e clique em **Commit changes**

**Opção B — Pela linha de comando (Git):**
```bash
cd /caminho/para/orlandotrip
git init
git add .
git commit -m "primeira versão do OTP"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/orlandotrip.git
git push -u origin main
```

### Passo 3 — Ativar o GitHub Pages

1. No repositório no GitHub, clique em **Settings** (engrenagem no topo)
2. Menu da esquerda → **Pages**
3. Em **Source**, escolha **Deploy from a branch**
4. Em **Branch**, escolha **main** e a pasta **/ (root)**
5. Clique em **Save**
6. Aguarde 1–2 minutos. Vai aparecer no topo: **"Your site is live at https://SEU-USUARIO.github.io/orlandotrip/"**

### Passo 4 — Instalar no celular

1. No celular, abra a URL acima no Safari (iPhone) ou Chrome (Android)
2. **iPhone:** botão de compartilhar (quadrado com seta) → **Adicionar à Tela de Início**
3. **Android:** menu de três pontos → **Instalar app** ou **Adicionar à tela inicial**
4. Pronto! Vai aparecer um ícone OTP roxo na tela inicial, abre como um app de verdade.

---

## Como atualizar o app depois

Toda vez que você editar `index.html` ou outros arquivos:

1. Suba a nova versão pelo GitHub (mesmo passo 2 acima — o GitHub vai sobrescrever os arquivos antigos)
2. **IMPORTANTE:** Se você editar `index.html` ou estilos, troque também a versão do cache no `sw.js`:
   - Abra `sw.js`
   - Mude a linha `const CACHE_VERSION = 'otp-v2';` para `'otp-v3'`, `'otp-v4'` etc.
   - Isso força o celular a baixar a versão nova em vez de usar a antiga em cache.
3. Faça commit. Em até 2 minutos o GitHub Pages publica a atualização.
4. No celular, feche o app e abra de novo — vai pedir pra atualizar.

---

## Estrutura dos arquivos

```
orlandotrip/
├── index.html              ← App inteiro (HTML + CSS + JS num arquivo só)
├── manifest.webmanifest    ← Configuração PWA (nome, ícones, cores)
├── sw.js                   ← Service Worker (cache offline)
├── icon-192.png            ← Ícone 192×192 (Android home screen)
├── icon-512.png            ← Ícone 512×512 (splash screen, app store badges)
├── _make_icons.py          ← Script Python pra regerar os ícones (opcional)
└── README.md               ← Este arquivo
```

---

## Privacidade

Tudo fica salvo **só no seu celular** (localStorage do navegador). Nada vai pra nenhum servidor. Se você desinstalar o app ou limpar os dados do navegador, perde os dados — então, se quiser, anote os perfis em outro lugar como backup.

O modo GPS pede permissão de localização e usa **só dentro do seu celular** pra calcular a distância até cada parque. Nada sai do dispositivo.

---

## Personalizar mais

Quer mudar algo? Tudo está dentro de `index.html`:
- **Lista de parques e atrações:** procure por `const PARKS =` e `const ATTRACTIONS =`
- **Cores e tema:** procure por `:root {` no CSS
- **Textos PT/EN:** procure por `const I18N =`
- **Lógica de recomendação:** procure pela função `scoreAttraction`

---

Feito com 💜 pra ser usado por qualquer família, em qualquer viagem a Orlando.
