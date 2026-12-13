---
title: "xv6 页表实验：实现 pgaccess 系统调用"
published: 2026-12-11
description: "沿着 Sv39 三级页表找到叶子 PTE，读取并清除访问位，用一段位掩码记录哪些页面被访问过。"
tags: ["页表","RISC-V","系统调用"]
category: "学习"
series: "xv6"
draft: false
---

## 从一次查询开始

假设要检查从 base 开始的 8 个页面，只访问第 1 和第 3 页，期望结果就是 00001010，即十进制 10。约定最低位对应第 0 页。返回一个掩码就能批量汇报结果。

## 找到已有的页表项

Sv39 的页内偏移是 12 位，再往上是三段各 9 位的索引。walk 的第三个参数传 0，因为查询操作不应该分配新页表。这里假设检查的是普通 4 KiB 用户页，示例最多检查 32 页。

~~~c
uint mask = 0;
for (int i = 0; i < n; i++) {
    pte_t *pte = walk(p->pagetable, base + i * PGSIZE, 0);
    if (!pte || !(*pte & PTE_V) || !(*pte & PTE_U)) continue;
    if (*pte & PTE_A) {
        mask |= 1U << i;
        *pte &= ~PTE_A;
    }
}
~~~

PTE_A 是第 6 位，最低位编号为 0。只写 *pte & ~PTE_A 会算出新值又把它丢掉，必须把结果写回。入口还要检查页数、地址对齐、MAXVA 和区间越界，再用 copyout 返回结果。

## 第二次查询才是关键

连续调用两次，中间不碰被测缓冲区。第二次应返回 0。让结果缓冲区独立于被测页面，否则写回结果也可能留下新访问记录。真实系统还需要考虑清理地址翻译缓存及并发修改，这里只讨论实验范围。

~~~c
pgtbltest
usertests
~~~
