# Deephome 加拿大房产搜索

[打开网站](https://app.deephome.ca) · [English](./README.md)

用中文或英文描述找房条件，查看匹配依据，登录后可跨设备收藏。平台区分发布方标注明确空置的出租户型、市政出售项目，以及提供楼宇与户型信息的公共住房名录。房源详情保留数据来源、核对日期、原始链接和已公布的价格。

可以通过邮箱和密码注册，也可以即时创建私人登录密钥账户。请将密钥保存到密码管理器，它用来在不同设备上打开同一份收藏，遗失后无法补发。

## 搜索示例

- `多伦多两房靠近地铁` 查找有两卧户型、距离轨道交通站点一公里内的房屋。结果注明站名及直线距离。
- `Two bedrooms under $1,600 in Edmonton` 同时约束城市、卧室数和预算。
- `Co-ops near transit in Toronto` 组合合作住房与交通条件。
- `Near Queen Elizabeth Park in Vancouver` 按房屋到市政数据中公园坐标的距离查询。

## 本地运行

导航栏字标、浏览器图标、分享图片和薄荷绿配色均取自 [DeepHome 品牌官网仓库](https://github.com/VanillaCoca/deephome-website/tree/0916e2071552fc24487734324e8e44e671c4ca64/assets)。

使用 Node.js 22 或 24，执行 `npm ci` 和 `npm run dev`。搜索使用仓库中的真实数据快照。启用账户时，把 Supabase 公共项目地址和可发布密钥写入本地 `.env.local` 中的 `NEXT_PUBLIC_SUPABASE_URL` 和 `NEXT_PUBLIC_SUPABASE_ANON_KEY`，应用 `supabase/migrations` 中的数据库迁移，并在 Supabase Auth 配置站点的 `/auth/callback` 回调地址。

`npm test` 验证搜索规则，`npm run typecheck` 检查类型，`npm run build` 进行生产构建。数据刷新方法、API 参数和工程结构详见[英文说明](./README.md)。数据与图片归属见[来源页](https://app.deephome.ca/sources)。
