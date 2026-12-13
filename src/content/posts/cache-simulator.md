---
title: "从零实现 Cache 模拟器：地址拆分与 LRU"
published: 2026-12-09
description: "从一条内存访问记录出发，定位组、比较 Tag，再用时间戳确定应该替换哪条缓存行。"
tags: ["Cache Lab","LRU","位运算"]
category: "学习"
series: "csapp"
draft: false
---

## 地址里没有 valid 位

valid 位属于缓存行的元数据。地址从低到高拆成块内偏移、组索引和标记。用无符号 64 位整数处理 trace，先验证 s、b 非负且总和小于 64。

~~~c
uint64_t set = (addr >> b) & ((1ULL << s) - 1);
uint64_t tag = addr >> (s + b);
~~~

例如 s=5、b=5，0x100 的组号是 8，0x500 的组号也是 8。二者相差一个 1 KiB 缓存容量，Tag 差 1。

## 一次访问只做一次决策

先遍历目标组，命中就更新 last_used 并返回。未命中优先用无效行，全满再找 last_used 最小的有效行。每次访问都推进时钟，包括命中。

## 用最短轨迹检查计数

跳过 I，L 与 S 各访问一次，M 相当于读后立即写。对直接映射缓存，从冷启动运行以下三条记录。

~~~c
 L 100,4
 M 100,4
 S 500,4
~~~

第一次未命中，第二条贡献两次命中，最后一条发生驱逐。结果应为 hits=2、misses=2、evictions=1。
