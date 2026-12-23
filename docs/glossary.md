# Glossary

The words of the engine, the product and the website, in every language. One concept has one word on every screen. The
engine's words live in `src/engine`, the interface's in `src/messages`.

| Concept | English | 简体中文 | 繁體中文 | Français | Español |
| --- | --- | --- | --- | --- | --- |
| home | home | 房子，一套 | 房子，一間 | logement | vivienda |
| search | search | 搜索 | 搜尋 | recherche | búsqueda |
| budget | budget | 预算 | 預算 | budget | presupuesto |
| fit, the number | fit | 匹配，匹配度 | 符合，符合度 | note | nota |
| best fit | best fit | 最合适 | 最合適 | le plus adapté | la que mejor encaja |
| best value | best value | 最划算 | 最划算 | meilleur compromis | mejor equilibrio |
| a stretch | worth stretching for | 值得多花一点 | 值得多花一點 | mérite un effort | merece un esfuerzo |
| conditions | conditions | 条件 | 條件 | critères | criterios |
| must have | must have | 必须满足 | 必須滿足 | indispensable | imprescindible |
| matters to you | matters to you | 你在意的 | 你在意的 | important pour vous | importante para ti |
| rules out | rules out | 排除 | 排除 | écarte | descarta |
| publisher | publisher | 发布方 | 刊登方 | annonceur | anunciante |
| queue | queue | 排队 | 排隊 | file d’attente | lista de espera |
| lottery | lottery | 抽签 | 抽籤 | tirage au sort | sorteo |
| apply | apply | 申请 | 申請 | candidater | solicitar |
| apply by | apply by | 申请截止 | 申請截止 | candidature jusqu’au | solicitudes hasta el |
| saved | saved | 收藏 | 收藏 | enregistré | guardada |
| sunlight | sunlight, hours of sun | 采光，日照 | 採光，日照 | lumière naturelle, heures de soleil | luz natural, horas de sol |
| quiet | quiet, calm | 安静 | 安靜 | calme | tranquilidad, tranquila |
| commute | commute | 通勤 | 通勤 | trajet | trayecto |
| viewing | viewing | 看房 | 看房 | visite | visita |
| rooms, all of them | rooms | 房间 | 房間 | pièces | habitaciones |
| bedrooms | bedrooms | 卧室 | 臥室 | chambres | dormitorios |
| street level | street level | 底层 | 底層 | rez-de-chaussée | planta baja |
| lift | lift | 电梯 | 電梯 | ascenseur | ascensor |
| sign in | sign in | 登录 | 登入 | se connecter | iniciar sesión |

## Voice

- Short sentences. No exclamation marks, no dashes, no praise for ourselves.
- Quotes are “ ” in English and Simplified, 「 」 in Traditional, « » in French and Spanish. A number and its unit stay on one
  line in every language (45 min, 60 m², 4 小时), with a hard space. `typeset` in `src/i18n/say.ts` does this for words that
  somebody typed or a model wrote.
- French says *vous*, uses ’ and a hard space before : ; ? ! and inside « ». Spanish says *tú* and opens with ¿. Chinese says 你,
  uses full-width marks and a space next to Latin letters and digits. Traditional follows Taiwan where it differs from Hong
  Kong: 陽台, 冷氣, 公尺. It says 地鐵 unless the place calls it 捷運.
- Money and sizes are written as the place writes them, so they match the listing. The words around them follow the reader.
- Chinese counts floors from the street, 地面以上第 3 层, because its third floor is one lower than the third here.
