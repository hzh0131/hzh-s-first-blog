---
title: "CSAPP Cache Lab 题解：缓存模拟与矩阵转置"
published: 2026-12-14
description: "实现 LRU 缓存模拟器，分析三种矩阵的访问冲突，记录从分块到 53 分的优化过程。"
tags: [CSAPP, Cache Lab, C, 矩阵转置]
category: 计算机系统
series: csapp
draft: false
---

## 目录
- [第一部分](#第一部分--模拟缓存实现)
  - [一些前置的知识](#一些前置的知识)
  - [解题思路](#解题思路)
    - [缓存初始化与释放](#缓存初始化与释放)
    - [缓存搜索及更新](#缓存搜索及更新)
    - [文件读取与处理](#文件读取与处理)
    - [字符串转整数的实现](#字符串转整数的实现原题给的提示是-atoi-但是我想用更安全的-strtol-优化一下)
    - [命令行参数获取](#命令行参数获取)
  - [踩过的坑](#踩过的坑)
  - [总结](#总结)

- [第二部分](#第二部分--矩阵转置)
  - [一些前置的知识](#一些前置的知识-1)
    - [几张我觉得很有用的照片](#几张我觉得很有用的图片)
    - [建立 Cache 的基本模型，明确需要优化的原因](#建立-cache-的基本模型明确需要优化的原因)
    - [Cache Set Index 的计算](#cache-set-index-的计算)
  - [解题思路](#解题思路-1) 
    - [思路演进](#思路演进)
    - [32*32](#32--32)
    - [64*64](#64--64)
    - [61*67](#61--67)
  - [总结与心得](#总结与心得)

--- 

## 第一部分--模拟缓存实现
> 第一部分的核心就是要模拟内存中初始化一块缓存，并且正确的模拟它的管理（比如模拟读取数据，写入数据，先读取再写入数据）。难点在于根据题目给的 trace 的内存访问记录来正确的模拟寻找合适内存块与统计 hits,misses，与eviction 的过程。并且最后通过 `printSummary` 函数打印出来。

### 一些前置的知识
因为内存的结构对于这道题来说实在太过重要，所以这里把内存结构示意图贴在这里，有助于更好理解 Cache 中 Sets,Lines,Blocks 之间的联系。 

![缓存组、缓存行与数据块](/images/csapp-cache-lab/image-9.png)



### 解题思路
#### 数据结构
- 一条 CacheLine 的结构。包括 valid （判断内存是否有效即是否为空），tag （比较是否 miss,hits 等），last_used （`时间戳`,我这里是存放上一次被用到的 clock 值，`越大表示越靠近现在这次内存搜索操作`）
```c
typedef struct{
    int valid; // v 判断是否有效
    unsigned long long tag; // tag
    unsigned long long last_used; //LRU 
}CacheLine;
```

- 一组（这里其实可以不用设置，因为题目设定是直接映射，一组里面只有一个 CacheLine ，不过为了显示内存结构，我这里还是加了这个结构体显得更严谨）
```c
typedef struct{
    CacheLine* lines;
} CacheSet;
```

- 定义了 Cache 结构体,用 Cache 表示一个缓存，Cache 里面有 s,b,E,S,B （缓存的各项数据）。hits,misses,evictions （缓存搜索与更新的三项数据，用于后面 print ）.block （配合`时间戳`使用）。Sets（保存下一级的内存结构指针）
```c
typedef struct 
{
    int s;
    int E;
    int b;
    int hits;
    int misses;
    int evictions; //发生LRU的次数
    size_t S;
    size_t B;
    unsigned long long clock;
    CacheSet* sets;
} Cache;
```



#### 缓存初始化与释放
```c
int initCache(Cache *cache, int s, int E, int b) //返回 0 表示成功，-1 表示失败
{
    if( cache==NULL || s<0 || E<=0 || b<0 )
    {
        fprintf(stderr,"invalid input\n");
        return -1;
    }
    
    if(s>=64||b>=64||s+b>=64)
    {
        fprintf(stderr,"s or b too large\n");
        return -1;
    }
    
    size_t S=(unsigned long long)1<<s; // 组数
    size_t B=(unsigned long long)1<<b; // 每一块有多少字节
    
    Cache* my_cache=cache;
    my_cache->sets=calloc(S,sizeof(CacheSet)); /*这里注意 sets 的内存申请与下面 CacheLines 的内存申请操作略有不同
                                               这里用的是 -> ，申请的大小是 S 乘 CacheSet 的数量，因为这里只需要给每一个CacheSet  分配一个指针即可。还有要注意的是要分配 sets 再分配 lines */ 

    if(my_cache->sets==NULL)
    {
        fprintf(stderr,"calloc failed\n");
        return -1;
    }
    
    my_cache->E=E;
    my_cache->B=B;
    my_cache->S=S;
    my_cache->s=s;
    my_cache->b=b;
    my_cache->clock=0;
    my_cache->hits=0;
    my_cache->evictions=0;
    my_cache->misses=0;
    

    for(size_t i=0;i<S;i++)
    {
        my_cache->sets[i].lines=calloc(E,sizeof(CacheLine)); /*这里要用 '.',分配的大小就是 E 乘上一个结构体的大小*/

        if(my_cache->sets[i].lines == NULL)
        {
            fprintf(stderr, "calloc failed\n");
            for(size_t j=0;j<i;j++)
            {
                free(my_cache->sets[j].lines);
            }
            free(my_cache->sets);
            my_cache->sets = NULL;    
            return -1;
        }
    }
    return 0;
}
```


```c
void freeCache(Cache *cache) //专门用来 free 内存的函数
{
    if(cache==NULL)
    {
        return;
    }
    
    if(cache->sets!=NULL)
    {
        size_t S=cache->S;
        for(size_t i=0;i<S;i++)
        {
            free(cache->sets[i].lines);
        }

        free(cache->sets);
        cache->sets=NULL;
    }
    return ;
}
```

#### 缓存搜索及更新
```c
    for(size_t i=0;i<E;i++)
    {
        CacheLine *line = &set->lines[i];

        if(line->valid == 1 && line->tag == tag) //hits 的情况
        {
            cache->hits++;
            line->last_used=++(cache->clock);
            return ;
        }
    }
    
    cache->misses++; //没有 gits,misses++

    size_t j=0; //找合适的内存
    for(;j<E;j++)
    {
        CacheLine *line = &set->lines[j];

        if(line->valid == 0 )
        {
            
            break;
        }
    }  

    if(j<E)  // 找到了
    {
        set->lines[j].valid=1;
        set->lines[j].tag=tag;
        set->lines[j].last_used=++(cache->clock);
        
    }

    else  //没找到，LRU
    {
        unsigned long long new_last_used=ULLONG_MAX;
        size_t sign=0;
        for(size_t k=0;k<E;k++)
        {
            if(set->lines[k].last_used<new_last_used)  // 保留先找到那一条内存行
            {
                new_last_used=set->lines[k].last_used;
                sign=k;
            }
        }

        set->lines[sign].last_used=++(cache->clock);
        set->lines[sign].tag=tag;
        cache->evictions++;
    }
    return ;
```

#### 文件读取与处理
```c    
    while((result=fscanf(fd," %c %llx,%d",&op,&addr,&size))==3)  //空格表示跳过空格，c表示操作类型，
                                                                 //llx表示内存地址，d表示内存的大小
    {
        if(op=='I')  // 读取指令，这道题中不需要管
        {
            continue;
        }

        else if(op=='L'||op=='S')  //L：读取数据，S：写入数据。都是一次操作
        {
            //printf("addr:%llx size:%d operate type:%c operate 1 time\n",addr,size,op);
            accessCache(cache,addr);
            continue;
        }

        else if(op=='M') //M：先读取再写入数据。两次操作。
        {
            //printf("addr:%llx size:%d operate type:%c operate 2 times\n",addr,size,op);
            accessCache(cache,addr);
            accessCache(cache,addr);
            continue;
        }

        else  //其他情况，非法输入
        {
            fprintf(stderr,"invalid operation\n");
            fclose(fd);
            return -1;
        }
    };
```
   
#### 字符串转整数的实现（原题给的提示是 atoi ,但是我想用更安全的 strtol 优化一下）
```c
int parseInt(const char *str, int min_value, int *result)
{
    char *endptr;
    errno = 0;

    long value = strtol(str, &endptr, 10); //核心就是用 endptr 来检验是否转换成功以及输入是否符合格式

    if(endptr == str)
        return -1;

    if(errno == ERANGE) // 超出范围
        return -1;

    if(*endptr != '\0')
        return -1;

    if(value < min_value || value > INT_MAX) //读出的 value 小于该变量的最小值或者太大导致溢出
        return -1;

    *result = (int)value;

    return 0;
}
```

#### 命令行参数获取
通过阅读 Cache Lab Implementation and Blocking 的提示，我们使用 getopt() 函数来获取命令行参数的字符串形式，然后用atoi()转换为要用的参数，最后用switch语句跳转到对应功能块。
```c
int main(int argc,char *argv[])
{
    int opt;
    int s=-1;
    int b=-1;
    int E=-1;
    char *t=NULL;

    while((opt=getopt(argc,argv,"s:E:b:t:"))!=-1)  //分别对 s,E,b,t 进行 getopt 解析出来它们后面跟着的参数并且存到 optarg 中
    {
        switch(opt){
            case 's':
                if(parseInt(optarg, 0, &s) == -1)
                    return 1;
                break;

            case 'E':
                if(parseInt(optarg, 1, &E) == -1)
                    return 1;
                break;

            case 'b':
                if(parseInt(optarg, 0, &b) == -1)
                    return 1;
                break;

            case 't':
            {
                t=optarg;
                break;
            }

            default:
            {
                fprintf(stderr, "Invalid arguments\n");
                return 1;
            }

        }
    
    }
    
    //检查参数是否全部提供
    if(s==-1||E==-1||b==-1||t==NULL)
    {
        fprintf(stderr,"Missing or invalid argument\n");
        return 1;
    }
    
    Cache my_cache={0}; //初始化 my_Cache
    if(initCache(&my_cache,s,E,b)<0)
    {
        fprintf(stderr,"init Cache falied\n");
        return 1;
    }

    if(readTrace(t,&my_cache) == -1)
    {
        fprintf(stderr, "readTrace failed\n");
        return 1;
    }
    
    printSummary(my_cache.hits, my_cache.misses, my_cache.evictions);
    freeCache(&my_cache);
    return 0;
}
```

### 踩过的坑
这个 Lab 第一部分我个人感觉还好，可能是因为有之前写模拟栈的基础，所以写起来感觉还好，思路不算很难。就是在那个处理字符串转整数的实现以及指针的使用那里稍微卡了一下。

### 总结
这个 Lab 第一部分确实让我对内存的结构以及理解加深了很多。顺便还复习了一下二进制以及掩码的知识。学习了一下 `strtof` 以及 `getopt` 的使用。还是挺喜欢这种一步步深入并且操作内存的感觉。（其实内存的结构让我莫名联想到了三级页表，虽然作用和结构都有挺多不同的，不过设计思想上还是有一点点相似的）


## 第二部分--矩阵转置
>实验要求
**这一部分有比较严格的代码规范**

| 条目 | 规范要求 |
| ---- | ---- |
| 局部变量 | 每个转置函数最多使用 12 个 int 类型的局部变量 |
| long 类型 | 不允许使用 long 绕过局部变量限制 |
| 数组 | 不允许自行定义额外的数组 |
| 动态内存 | 不允许使用 malloc 等动态内存分配函数 |
| 递归 | 不允许使用递归 |
| 输入矩阵 | 不允许修改 A |
| 输出矩阵 | 可以自由修改 B |
| 辅助函数 | 可以使用，但调用链上同时存在的局部变量总数不能超过 12 个 |
| 编译 | 必须保证没有编译警告 |


### 一些前置的知识
#### 几张我觉得很有用的图片
![实验缓存的容量与结构](/images/csapp-cache-lab/image-10.png)
---
![缓存访问流程](/images/csapp-cache-lab/image-11.png)
---
![地址拆分与缓存访问](/images/csapp-cache-lab/image-12.png)
---
![三类缓存未命中示例](/images/csapp-cache-lab/image-13.png)

#### 建立 Cache 的基本模型，明确需要优化的原因

在讨论算法之前，先明确本次实验的 Cache 配置。

| 参数 | 数值 | 含义 |
| :---: | :---: | :--- |
| `s` | 5 | Set Index 占 5 位 |
| `E` | 1 | 每个 Set 只有一条 Cache Line |
| `b` | 5 | Block Offset 占 5 位 |
| `S` | 32 | Cache 有 32 个 Set |
| `B` | 32 Bytes | 每个 Block 为 32 字节 |

因此：

$$
S = 2^5 = 32
$$

$$
B = 2^5 = 32\text{ Bytes}
$$

一个 `int` 占 4 Bytes，因此：

$$
\frac{32}{4} = 8
$$

>关键结论

一个 Cache Block 可以存放连续的 **8 个 int**。

**Cache 总容量：**

$$
32 \times 32 = 1024\text{ Bytes} = 1\text{ KB}
$$

还有一个非常重要的条件：

这是一个**直接映射 Cache（Direct-mapped Cache）**。

这意味着：

- 一个内存块只能映射到一个确定的 Set。
- 一个 Set 只能保存一个 Cache Block。
- 如果新的内存块映射到已经被占用的 Set，就必须替换原来的 Block。

这正是我们后面需要解决的问题。

#### Cache Set Index 的计算

假设内存地址为 `addr`，那么：

**位运算表达式：**

```c
SetIndex = (addr >> 5) & 31;
```

也可以理解为：

$$
SetIndex =
\left\lfloor \frac{addr}{32} \right\rfloor
\bmod 32
$$

因此，两个完全不同的内存地址，也可能映射到相同的 Set。

例如：

$$
addr_1 = 0x1000
$$

$$
addr_2 = 0x1400
$$

两者相差：

$$
0x400 = 1024 = 32 \times 32
$$

所以它们的 Set Index 相同。

如果它们都被访问，就可能发生替换。拿 64 * 64 的矩阵举例子，相邻行的元素（比如 A[1][1] 与 A[2][1]）中间差了 `64*4=256` bytes，而 set index 每过 `32*32=1024` 重复一次。那也就意味着如果按列遍历的话每增加 4 元素就会覆盖掉原来的 Cache，这就导致空间局部性非常低） 

**这就是 Conflict Miss（冲突未命中）的根本原因。**



### 解题思路
#### 思路演进
>从简单分块 → 四象限分块 → 尝试用 8*8 小矩阵分块寻找通用算法 → 认识不同矩阵的 Cache 冲突规律 → 针对不同矩阵设计专用算法。

>最终，我没有强行让三个矩阵使用同一种优化策略，而是根据矩阵尺寸、内存布局和 Cache 映射关系，分别设计了三种实现。（实际上是没招了，因为不这么干真过不了，悲 ！！！）

>这其实是整个实验最重要的收获：矩阵转置优化不能只考虑矩阵本身的计算过程，还必须考虑 A、B 两个矩阵在内存中的布局，以及它们访问 Cache 的时间顺序。

#### 32 * 32
以第1行为例，在从内存读 A[0][0] 的时候，除了 A[0][0] 被加载到缓存中，它之后的 A[0][1]---A[0][7] 也会被加载进缓存。

但是内容写入 B 矩阵的时候是一列一列地写入，在列上相邻的元素不在一个内存块上，这样每次写入都不命中缓存。并且一列写完之后再返回，原来的缓存可能被覆盖了，这样就又会不命中。我们来定量分析。

缓存只够存储一个矩阵的四分之一，A中的元素对应的缓存行每隔8行就会重复。A和B的地址由于取余关系，每个元素对应的地址是相同的。各个元素对应缓存行如下：

![32 阶矩阵各行对应的组号](/images/csapp-cache-lab/image-14.png)


对于A，每8个int就会占满缓存的一组，所以每一行会有 32/8 = 4 次不命中；而对于B，考虑最坏情况，每一列都有 32 次不命中，由此，算出总不命中次数为 4 × 32 + 32 × 32 = 1152。拿程序跑一下：

![初次转置测试结果](/images/csapp-cache-lab/image-15.png)


结果为 1183 比预估多了一点，这是对角线部分两者冲突造成的，后面会讲到。

回过头来，思考暴力做法：

![按列写入 B 时的访问位置](/images/csapp-cache-lab/image-16.png)


在写入B的前 8 行后，B的D区域就全部进入了缓存，此时如果能对D进行操作，那么就能利用上缓存的内容，不会miss；但是，暴力解法接下来操作的是C，每一个元素的写都要驱逐之前的缓存区，当来到第 2 列继续写D时，它对应的缓存行很可能已经被驱逐了，于是又要miss，也就是说，暴力解法的问题在于没有充分利用上已经进入缓存的元素。

分块解决的就是同一个矩阵内部缓存块相互替换的问题。

由上述分析，显然应考虑 8 × 8 分块，这样在块的内部不会冲突，接下来判断A与B之间会不会冲突
![A 与 B 中对应分块的组号](/images/csapp-cache-lab/image-17.png)


A中标红的块占用的是缓存的第 0，4，8，12，16，20，24，28组，而B中标红的块占用的是缓存的第2，6，10，14，18，16，30组，刚好不会冲突。事实上，除了对角线，A与B中对应的块都不会冲突。

>为什么除了对角线，A 和 B 对应的块都不会冲突？

这是整个图片最值得理解的地方。

我们把 $32 \times 32$ 矩阵划分为 $4 \times 4$ 个 $8 \times 8$ 分块。

1. 确定 A 和 B 中对应分块的位置

假设：

- $p$：A 中分块所在的块行编号。
- $q$：A 中分块所在的块列编号。

那么：

**A 中的分块为：**

$$
A[8p:8p+7][8q:8q+7]
$$

**转置之后，它对应 B 中的分块：**

$$
B[8q:8q+7][8p:8p+7]
$$

2. 分别计算 A 和 B 的组索引

对于 A：

$$
S_A(t)=(32p+4t+q)\bmod32
$$

由于 $32p$ 对 32 取模等于 0：

$$
\boxed{S_A(t)=(4t+q)\bmod32}
$$

对于 B：

$$
S_B(t)=(32q+4t+p)\bmod32
$$

因此：

$$
\boxed{S_B(t)=(4t+p)\bmod32}
$$

3. 分析两者的组索引关系

现在看两者的区别：

$$
S_A(t)\equiv q\pmod4
$$

$$
S_B(t)\equiv p\pmod4
$$

因此：

- 当 $p\neq q$ 时，两个集合的组索引余数不同，不可能映射到同一个 Set。
- 当 $p=q$ 时，两个集合的组索引完全相同，会发生冲突。

4. 最终结论

这就证明了：

$$
\boxed{\text{只有对角线上的 }8\times8\text{ 分块会发生 A/B 组冲突}}
$$

> **注意：** 这里所说的对角线，是指 $8\times8$ 分块组成的 $4\times4$ 分块矩阵的主对角线，而不是单个元素的对角线。

> **与前面的思路迭代联系起来：为什么 32×32 和 64×64 的优化策略不同？**

1. 32×32 与 64×64 的对比

| 比较项目 | 32×32 | 64×64 |
| :--- | :--- | :--- |
| **每行字节数** | 128B | 256B |
| **每行 Cache Block 数** | 4 | 8 |
| **相邻行组索引变化** | +4 | +8 |
| **8 行对应的组索引** | 8 个不同 Set | 4 个不同 Set，重复一次 |
| **非对角线 A/B 块** | 不冲突 | 不冲突（在相同基址对齐条件下） |
| **主要优化难点** | 对角线冲突 | 4 行重复映射导致的 B 内部冲突 |
| **优化思路** | 8×8 分块，延迟对角线写入 | 8×8 分块拆成四个 4×4，寄存器暂存和象限交换 |

2. 为什么两种矩阵的优化策略不同？

这里有一个特别容易忽略的地方：

**32×32 和 64×64 的区别，并不是 Cache 的大小或者 Cache Block 的大小发生了变化，而是矩阵每行的跨度发生了变化。**

3. 
  - 32×32 矩阵

每行占用 128 Bytes：

$$
128/32=4
$$

相邻行的组索引增加 4。

  -  64×64 矩阵

每行占用 256 Bytes：

$$
256/32=8
$$

相邻行的组索引增加 8。

恰恰是这个差异，导致了两种矩阵不同的优化方向。

4. 最后总结

- **32×32：** 一个 8×8 分块的 8 行可以映射到 8 个不同的 Cache Set，因此主要解决 A、B 对角线分块之间的冲突。
- **64×64：** 一个 8×8 分块的 8 行只有 4 个不同的 Cache Set，后 4 行与前 4 行重复映射，因此需要将其拆成四个 4×4，并通过寄存器暂存和交换中间象限，避免 Cache Line 反复替换。

我们可以把这两种情况理解为：

**32×32 主要是 A 与 B 之间的冲突问题；64×64 则还需要额外解决同一个 8×8 分块内部的组索引重复问题。**

**这正是为什么我们不能简单地把同一套矩阵转置算法应用于所有矩阵尺寸。**


所以，对于非对角线上的块，本身就没有额外的冲突；对于对角线上的块，写入A每一行的第一个元素后，这一行的元素都进入了缓存，我们就立即用本地变量存下这 8 个元素，随后再复制给B。这样，就避免了第一个元素复制时，B把A的缓冲行驱逐，导致没有利用上A的缓冲。

```c
if(N==32&&M==32)
    {
       for(row_start=0;row_start+8<=N;row_start+=8)
       {
            for(line_start=0;line_start+8<=M;line_start+=8)
            {
                if(row_start==line_start) //对角线小块
                {
                    for(i=row_start;i<row_start+8;i++)
                    {
                        tmp0=0;
                        tmp1=-1;
                        for(j=line_start;j<line_start+8;j++)
                        {
                            if(i==j) // 找出对角线上的元素
                            {
                                tmp1=j;
                                tmp0=A[i][j];
                            }

                            else //对角块的普通元素
                            {
                                B[j][i]=A[i][j];
                            }
                        }

                        if(tmp1!=-1) //单独处理对角线上的元素
                        {
                            B[tmp1][tmp1]=tmp0;
                        }
                    }
                    
                }

                else //非对角线小块
                {
                    for(i=row_start;i<row_start+8;i++)
                    {
                        for(j=line_start;j<line_start+8;j++)
                        {
                            B[j][i]=A[i][j];
                        }
                    }
                }
            }
       }

    }
```

结果如下：


![32 阶矩阵优化后的测试结果](/images/csapp-cache-lab/image-18.png)

**满分！**


#### 64 * 64
这里一开始依旧是沿用 32 乘 32 矩阵同款的8 乘 8 分块。然而，这里我第一次的测试结果虽然不错，但是没有满分。这是为什么呢？这是因为与 32 乘 32 矩阵相比，64 乘 64 的矩阵一行会占 8 个 block，这就导致非常容易引起 index 重复（因为缓存容量一共也就 1024 B，每4行就要重复一次，会把原来写入缓存的数据覆盖掉）。而 32 乘 32 的矩阵一行占 4 个block，这就可以保证在同一个 8 乘 8 矩阵小块内所有行的 index 是不重复的（4 乘 8 刚好为 32）。

所以我就想能否通过把 8 乘 8 矩阵分块改成 4 乘 4 矩阵分块（这样虽然一行占了 8 个 block 但是因为行数变少了所以刚好 8 乘 4 还是 32，可以保证统一个小块内的所有行的 index 不重复）。但是实验证明 misses 数比第一种算法还高！其实原因也很简单，我们仔细思考一下就能发现因为一个 block 是 32 位，而一个 int 占 4 位，如果采用 8 乘 8 分块的话刚好可以利用完整个 block （举个例子，当 A[0][0] 发生`冷不命中`的时候，缓存会把 A[0][0] 写入，同时加载写入 A[0][1] 到 A[0][7]，那么后面访问这几个数据的时候就可以直接从缓存中读而不用重新去内存中加载，这就提高了空间局部性）。然而如果用 4 乘 4 矩阵分块的话可能就只能利用到一个 block 中的前 4 个元素，等到后面再访问的时候，之前写入缓存但是还没有用到的 4 个元素可能就已经被新的数据覆盖了，这就导致空间局部性低，misses 数量自然也就高了。 

那么有没有办法既可以避免 8 乘 8 分块带来的 index 重复造成的 `conflict misses` ，又能发挥出 8 乘 8 矩阵的空间局部性优势呢？有的兄弟，有的。根据题目的提示，我们最多可以引入 12 个 int 类型的变量，那也就是说我们可以把某些变量作为 “寄存器”，让它们先把读取的数据存起来后面再写入，同时我们读取了 A 的前 4 行的数据后尽量写入 B 的前四行，这样就避免了因为写到 B 的下面四行而导致 index 重复而覆盖掉本来在缓存中的 A 的元素而造成 `conflict misses`。

我的策略详细拆解如下:
- 第一步，将A的左上和右上一次性复制给B
- 第二步，将B的右上移到正确的左下位置上，并且将A的左下复制给B的已经空出的右上
- 第三步，把A的右下复制给B的右下

画出图解如下：
>这里的A和B均表示两个矩阵中的 8 × 8 块
1. 第 1 步：

将A的左上和右上一次性复制给B

![第一步，转置上半块并暂存右上块](/images/csapp-cache-lab/image-20.png)


此时B的前 4 行就在缓存中了，接下来考虑利用这个缓存 。可以看到，为了利用A的缓存，第 2 块放置的位置实际上是错的（这里实际上是暂存在 B 的前四行中，后面会写到正确的位置上），接下来就用本地变量保存 A 中 右上 块的内容并提前转置好，为后面的交换做铺垫。

```c
tmp4=A[i][j+4];
tmp5=A[i][j+5];
tmp6=A[i][j+6];
tmp7=A[i][j+7];

---

B[j][i+4]=tmp4;
B[j+1][i+4]=tmp5;
B[j+2][i+4]=tmp6;
B[j+3][i+4]=tmp7;

```


2. 第 2 步：

将B的右上移到正确的左下位置上，并且将A的左下复制给B的已经空出的右上

![第二步，交换暂存块与左下块](/images/csapp-cache-lab/image-19.png)

> 图中箭头表示数据去向。实际写入顺序以代码为准。每轮先保存 B12 的一行，再用 A21 的一列覆盖这一行，最后把暂存值写到 B21。

```c
    i=row_start+4;
    j=line_start;


    for(i=0;i<4;i++)
    {
        // 读取 A21 的一列
        tmp0=A[row_start+4][line_start+i];
        tmp1=A[row_start+5][line_start+i];
        tmp2=A[row_start+6][line_start+i];
        tmp3=A[row_start+7][line_start+i];

        // 读取 B12 对应的一行
        tmp4=B[line_start+i][row_start+4];
        tmp5=B[line_start+i][row_start+5];
        tmp6=B[line_start+i][row_start+6];
        tmp7=B[line_start+i][row_start+7];

        // A21 -> B12
        B[line_start+i][row_start+4]=tmp0;
        B[line_start+i][row_start+5]=tmp1;
        B[line_start+i][row_start+6]=tmp2;
        B[line_start+i][row_start+7]=tmp3;

        // 原 B12 -> B21
        B[line_start+4+i][row_start]=tmp4;
        B[line_start+4+i][row_start+1]=tmp5;
        B[line_start+4+i][row_start+2]=tmp6;
        B[line_start+4+i][row_start+3]=tmp7;
    }
```



第 3 步：

现在缓存已经利用到极致了，可以正常处理B的右下了

```c
//A 右下角存入 B 右下角
    i=row_start+4;
    j=line_start+4;
    
    //第一行
    tmp0=A[i][j];
    tmp1=A[i][j+1];
    tmp2=A[i][j+2];
    tmp3=A[i][j+3];

    B[j][i]=tmp0;
    B[j+1][i]=tmp1;
    B[j+2][i]=tmp2;
    B[j+3][i]=tmp3;

    //第二行
    tmp0=A[i+1][j];
    tmp1=A[i+1][j+1];
    tmp2=A[i+1][j+2];
    tmp3=A[i+1][j+3];

    B[j][i+1]=tmp0;
    B[j+1][i+1]=tmp1;
    B[j+2][i+1]=tmp2;
    B[j+3][i+1]=tmp3;

    //第三行
    tmp0=A[i+2][j];
    tmp1=A[i+2][j+1];
    tmp2=A[i+2][j+2];
    tmp3=A[i+2][j+3];

    B[j][i+2]=tmp0;
    B[j+1][i+2]=tmp1;
    B[j+2][i+2]=tmp2;
    B[j+3][i+2]=tmp3;

    //第四行
    tmp0=A[i+3][j];
    tmp1=A[i+3][j+1];
    tmp2=A[i+3][j+2];
    tmp3=A[i+3][j+3];

    B[j][i+3]=tmp0;
    B[j+1][i+3]=tmp1;
    B[j+2][i+3]=tmp2;
    B[j+3][i+3]=tmp3;
```

![第三步，转置右下块](/images/csapp-cache-lab/image-21.png)

这样就实现了转置，且消除了同一行中的冲突，具体代码如下：

```c
    if(N==64&&M==64)
    {
        while(row_start<N)
        {
            while(line_start<M)
            {
                
                //A 左上角存入 B 左上角 A 右上角存入 B 右上角
                i=row_start;
                j=line_start;
                
                
                //第一行
                tmp0=A[i][j];
                tmp1=A[i][j+1];
                tmp2=A[i][j+2];
                tmp3=A[i][j+3];
                
                tmp4=A[i][j+4];
                tmp5=A[i][j+5];
                tmp6=A[i][j+6];
                tmp7=A[i][j+7];

                B[j][i]=tmp0;
                B[j+1][i]=tmp1;
                B[j+2][i]=tmp2;
                B[j+3][i]=tmp3;

                
                B[j][i+4]=tmp4;
                B[j+1][i+4]=tmp5;
                B[j+2][i+4]=tmp6;
                B[j+3][i+4]=tmp7;
                
                
                
                //第二行
                tmp0=A[i+1][j];
                tmp1=A[i+1][j+1];
                tmp2=A[i+1][j+2];
                tmp3=A[i+1][j+3];
                tmp4=A[i+1][j+4];
                tmp5=A[i+1][j+5];
                tmp6=A[i+1][j+6];
                tmp7=A[i+1][j+7];


                B[j][i+1]=tmp0;
                B[j+1][i+1]=tmp1;
                B[j+2][i+1]=tmp2;
                B[j+3][i+1]=tmp3;

                
                B[j][i+4+1]=tmp4;
                B[j+1][i+4+1]=tmp5;
                B[j+2][i+4+1]=tmp6;
                B[j+3][i+4+1]=tmp7;
                
                
                
                //第三行
                tmp0=A[i+2][j];
                tmp1=A[i+2][j+1];
                tmp2=A[i+2][j+2];
                tmp3=A[i+2][j+3];
                tmp4=A[i+2][j+4];
                tmp5=A[i+2][j+5];
                tmp6=A[i+2][j+6];
                tmp7=A[i+2][j+7];

                B[j][i+2]=tmp0;
                B[j+1][i+2]=tmp1;
                B[j+2][i+2]=tmp2;
                B[j+3][i+2]=tmp3;

                
                B[j][i+4+2]=tmp4;
                B[j+1][i+4+2]=tmp5;
                B[j+2][i+4+2]=tmp6;
                B[j+3][i+4+2]=tmp7;
                
                
                
                //第四行
                tmp0=A[i+3][j];
                tmp1=A[i+3][j+1];
                tmp2=A[i+3][j+2];
                tmp3=A[i+3][j+3];

                B[j][i+3]=tmp0;
                B[j+1][i+3]=tmp1;
                B[j+2][i+3]=tmp2;
                B[j+3][i+3]=tmp3;

                tmp4=A[i+3][j+4];
                tmp5=A[i+3][j+5];
                tmp6=A[i+3][j+6];
                tmp7=A[i+3][j+7];

                B[j][i+4+3]=tmp4;
                B[j+1][i+4+3]=tmp5;
                B[j+2][i+4+3]=tmp6;
                B[j+3][i+4+3]=tmp7;



                //A 左下角存入 B 右上角，并把暂存在 B 右上角的矩阵写到 B 的左下角 
                i=row_start+4;
                j=line_start;
                

                for(i=0;i<4;i++)
                {
                    // 读取 A21 的一列
                    tmp0=A[row_start+4][line_start+i];
                    tmp1=A[row_start+5][line_start+i];
                    tmp2=A[row_start+6][line_start+i];
                    tmp3=A[row_start+7][line_start+i];

                    // 读取 B12 对应的一行
                    tmp4=B[line_start+i][row_start+4];
                    tmp5=B[line_start+i][row_start+5];
                    tmp6=B[line_start+i][row_start+6];
                    tmp7=B[line_start+i][row_start+7];

                    // A21 -> B12
                    B[line_start+i][row_start+4]=tmp0;
                    B[line_start+i][row_start+5]=tmp1;
                    B[line_start+i][row_start+6]=tmp2;
                    B[line_start+i][row_start+7]=tmp3;

                    // 原 B12 -> B21
                    B[line_start+4+i][row_start]=tmp4;
                    B[line_start+4+i][row_start+1]=tmp5;
                    B[line_start+4+i][row_start+2]=tmp6;
                    B[line_start+4+i][row_start+3]=tmp7;
                }
                
                
                

                //A 右下角存入 B 右下角
                i=row_start+4;
                j=line_start+4;
                
                //第一行
                tmp0=A[i][j];
                tmp1=A[i][j+1];
                tmp2=A[i][j+2];
                tmp3=A[i][j+3];

                B[j][i]=tmp0;
                B[j+1][i]=tmp1;
                B[j+2][i]=tmp2;
                B[j+3][i]=tmp3;

                //第二行
                tmp0=A[i+1][j];
                tmp1=A[i+1][j+1];
                tmp2=A[i+1][j+2];
                tmp3=A[i+1][j+3];

                B[j][i+1]=tmp0;
                B[j+1][i+1]=tmp1;
                B[j+2][i+1]=tmp2;
                B[j+3][i+1]=tmp3;

                //第三行
                tmp0=A[i+2][j];
                tmp1=A[i+2][j+1];
                tmp2=A[i+2][j+2];
                tmp3=A[i+2][j+3];

                B[j][i+2]=tmp0;
                B[j+1][i+2]=tmp1;
                B[j+2][i+2]=tmp2;
                B[j+3][i+2]=tmp3;

                //第四行
                tmp0=A[i+3][j];
                tmp1=A[i+3][j+1];
                tmp2=A[i+3][j+2];
                tmp3=A[i+3][j+3];

                B[j][i+3]=tmp0;
                B[j+1][i+3]=tmp1;
                B[j+2][i+3]=tmp2;
                B[j+3][i+3]=tmp3;

                
                line_start+=8;        
        }
        
            
            row_start+=8;
            line_start=0;
        }

    }
```

结果如下：

![64 阶矩阵的 1196 次未命中](/images/csapp-cache-lab/image-22.png)

**满分！**


#### 61 * 67
这个矩阵我的做法没有太大创新，更多是把前面两个矩阵的优化方法进行组合还有不同数据的尝试，最终通过 32 乘 16 分块还有对角线延迟写入拿到了满分。具体代码实现如下:

```c
    if(M==61 && N==67)
    {
        row_start=0;

        while(row_start<N)
        {
            line_start=0;

            while(line_start<M)
            {
                i=row_start;

                while(i<N && i<row_start+32)
                {
                    tmp1=0;

                    j=line_start;

                    while(j<M && j<line_start+16)
                    {
                        if(i==j)
                        {
                            tmp0=A[i][j];
                            tmp1=1;
                        }

                        else
                        {
                            B[j][i]=A[i][j];
                        }

                        j++;
                    }

                    if(tmp1==1)
                    {
                        B[i][i]=tmp0;
                    }

                    i++;
                }

                line_start+=16;
            }

            row_start+=32;
        }
    }
```

结果如下：

![61 × 67 矩阵的 1901 次未命中](/images/csapp-cache-lab/image-23.png)

**满分！**

附上三个矩阵以及第一个 lab 的总分图

![Cache Lab 总成绩 53 分](/images/csapp-cache-lab/image-24.png)

**满分！**

### 总结与心得
>大分块和小分块各有优缺点，我们要做的就是在不断试错优化中找到合适的分块矩阵大小并且找到合适的数据处理策略，一次来实现矩阵转置算法的优化。

#### 大分块：

- 优点：

1. 减少循环控制开销

   分块数量减少，外层循环次数减少，边界判断等操作也会减少。

2. 有更多机会利用时间局部性

   一个大块中包含更多数据，可以在处理这个区域时重复使用已经访问过的 Cache Block。

3. 提高连续数据处理的效率

   可以一次安排更多连续数据的读取和处理，减少频繁切换小块带来的开销。

4. 有更大的调度空间

   可以将一个大块拆成多个子块，安排读取、暂存、交换和写入的顺序。

- 缺点：

1. 工作集（Working Set）变大

   需要在较短时间内访问更多 Cache Block。

   如果当前需要使用的数据超过 Cache 容量，就容易发生 Capacity Miss。

2. Cache 冲突可能更加严重

   假设 A、B 的部分数据映射到相同的 Set，大分块可能让更多相互冲突的 Cache Block 在同一阶段内交替访问。

3. 寄存器压力增大

   如果想把更多数据暂存到寄存器，就需要更多局部变量，甚至可能造成寄存器溢出。

4. 数据调度更加复杂

   大块中的数据更多，A 和 B 的访问顺序更难安排。


#### 小分块：

- 优点：

1. 控制同时访问的数据规模

   每次处理的数据较少，比较容易控制当前活跃的 Cache Block。

2. 更容易规避局部冲突

   可以将大区域拆开，分阶段处理，避免某些冲突数据同时频繁访问。

3. 更容易利用寄存器优化

   例如将 8×8 拆成四个 4×4，可以针对 A12、A21 等区域设计专门的交换策略。

4. 边界处理更加灵活

   对于 61×67 这样的非规则矩阵，小分块更容易处理剩余区域。

- 缺点：

1. 可能无法充分利用 Cache Block

   Cache Block 是 32 Bytes，可以存储 8 个 int。

   如果使用 4×4 分块：
$$
4\times4\text{ Bytes}=16\text{ Bytes}
$$

   一行只有 4 个 int，只占一个 Cache Block 的一半。

   如果后续没有及时利用同一个 Block 中剩余的数据，就会浪费空间局部性。

2. 循环控制开销增加

   分块越小，循环次数越多。

3. 可能增加重复访问

   一个 Cache Block 可能被多个小块共同使用。如果处理顺序不合理，前一个小块加载的数据可能在下一个小块使用之前就已经被替换。

4. 可能破坏时间局部性

   如果为了处理其他小块而频繁切换访问区域，原本可以复用的数据可能无法及时再次访问。


**值得注意的是：小分块不一定减少 Set Index 重复**

首先，Set Index 是由内存地址决定的：
$$
SetIndex=(Address>>b)\ \&\ (S-1)
$$

在本次 Cache Lab 中：
- $b=5$，Block 大小为 32 Bytes。
- $s=5$，Set 数量为 32。
- $E=1$，直接映射 Cache。
因此：
$$
SetIndex=(Address>>5)\ \&\ 31
$$

注意：无论把矩阵划分为 4×4、8×8 还是 16×16，同一个元素对应的 Set Index 都不会改变。

例如：

假设 A 和 B 的两个 Cache Block 都映射到 Set 8。

即使你把矩阵从 16×16 划分成 8×8，它们仍然映射到 Set 8。

真正发生变化的是：
- 什么时候访问 A？
- 什么时候访问 B？
- A 和 B 对应的 Cache Block 是否需要同时保留？
- 访问其中一个 Block 时，是否会替换另一个 Block？
因此，小分块能够改善某些冲突，是因为它改变了访问顺序和活跃数据集合，而不是直接改变了 Set Index。**这两者一定要区分开。**


**总之，试错是必不可少的一环，在慢慢改进中算法才会越来越高效。**
