---
name: domain-go-live-check
display_name: 域名上线检查 · 解析与中转
display_name_en: "Domain Go-Live Check · DNS & Proxy"
description: 当用户要判断一个域名能不能上线、解析为什么不通、要不要改 NS、Worker/反代为什么绑不上或配置是否安全时使用；给出一页可执行的上线检查表。不适用于建站与页面设计本身、证书申请流程、以及已确认是上游服务故障的排查。
description_zh: "域名上线检查：先判 hold 再改 NS、三解析器对照体检、改 NS 前的记录迁移清单、反代三约束与密钥形态选择。"
description_en: "Domain go-live checklist: hold before NS, tri-resolver sanity checks, record migration, proxy constraints and key-handling modes."
version: 0.1.0
author: "skill-forge samples"
examples_zh:
  - "我这个域名解析一直 NXDOMAIN，是不是该改 NS？"
  - "Worker 路由绑不上域名，帮我查是哪一步卡住"
  - "反代配好了，但客户端拿到 200 却是错误内容，怎么查"
examples_en:
  - "My domain keeps returning NXDOMAIN — should I switch nameservers?"
  - "Worker routes won't bind to my domain; where is it stuck?"
  - "My proxy returns 200 for failures — how do I diagnose it?"
license: MIT
---

# 域名上线检查 · 解析与中转

> 只做一件事：在「域名能不能上线」这件事上，把该先做的、该后做的、以及做了会白做的区分开。

## 0. 什么时候用 / 不用

**用**：解析不通要定位；要不要改 NS；反代/Worker 绑不上；反代配置是否安全；换服务商前要迁哪些记录。
**不用**：建站与页面设计；证书签发流程；已确认是上游服务故障的排障。

## 1. 顺序：先状态，后解析，最后才动 NS

| 顺序 | 检查 | 判据 |
|---|---|---|
| 1 | 域名状态 | `server hold` 先解（未实名 / 注册邮箱未验证 / 新注册 add period / 欠费）；hold 未解，改 NS 无效 |
| 2 | 解析体检 | 三个解析器都查：`223.5.5.5` / `119.29.29.29` / `1.1.1.1` |
| 3 | 对照组 | 同时解析一个正常域名；全 NXDOMAIN 而对照正常 = 域名/NS 问题，不是网络 |
| 4 | 记录清单 | 改 NS 前导出 A / CNAME / MX / TXT / 子域记录 |
| 5 | 绑反代 | NS 已指向目标服务商后，routes/自定义域才有意义 |

**最常见的白做**：看到 NXDOMAIN 就去改 NS——hold 没解时这一步不生效，还会把原记录搞丢。

## 2. 改 NS 的代价（必须先说清）

把 NS 从 A 服务商改到 B，**A 的原解析记录不再生效**。要迁的必须提前在 B 建好：

- 站点 A/CNAME
- 邮件 MX 与 SPF/DKIM/DMARC 的 TXT
- 验证类 TXT（搜索引擎、证书、第三方回调）
- 子域服务（API、CDN、对象存储）

改完生效需要几分钟到几小时；期间按「旧记录已失效」来准备，而不是「新旧并存」。

## 3. 反代/中转：三条硬约束

1. **只放行必要路径前缀**——否则等于开放代理（例：只放 `/v1beta/` 前缀，其余 404）。
2. **密钥进 Secret/环境变量**，不进代码、不进仓库。
3. **原样回传上游状态码**——把 4xx/5xx 包成 200，会让客户端把失败当成功重试，排查成本翻倍。

## 4. 密钥形态：二选一，写清边界

| 形态 | 做法 | 边界 |
|---|---|---|
| A 透传 | 客户端持真 key，Authorization 原样转发 | 不保护 key；适合内部可信环境 |
| B 托管 | key 存在服务端 Secret | 要防被当免费额度池（限流/来源限制） |

**不论哪种**：中转只解决「出站可达」，上游的限流、计费、模型/接口可用性、key 权限都不变。

## 5. 验收表（每项都要有通过条件）

1. 状态：无 `hold`/`transfer prohibited` 等阻断状态。
2. 解析：三解析器一致指向预期目标。
3. 生效对照：正常域名同时可解析（排除本地网络问题）。
4. 记录迁移：改 NS 前清单里的每一项都能在新服务商找到。
5. 反代：非白名单路径返回 404/403，上游 4xx/5xx 原样透出。
6. 密钥：仓库与前端产物里搜不到 key；搜索命令见团队规范。
7. 过期：域名到期日与自动续费状态已确认。

## 6. 反例（踩过就知道）

- 只测一个解析器就断言「域名坏了」。
- 未确认 hold 原因就提交 NS 修改。
- 改 NS 后才发现邮件验证 TXT 没迁。
- 反代把上游 401 包成 200，客户端反复重试。
- 把「能 curl 到 200」当上线验收（白屏也能 200）。
