#!/usr/bin/env python3
"""
獅尾四季春加糖字型 subset 腳本
===============================
全字庫每檔約 7MB（含約 42,800 字），載入很慢。此腳本擷取報告實際會用到的
字集：Big5 全字集（涵蓋台灣幾乎所有學生／老師姓名用字）＋ data.js 評語庫／
指標／樂器名 ＋ 報告硬編標題 ＋ ASCII／常用標點，產出小型 woff2。

用法（本機需 pip install fonttools brotli）：
    1. 下載全字庫 Regular / Bold woff2：
       BASE="https://cdn.jsdelivr.net/gh/max32002/swei-spring@1.068/WebFont/CJK%20TC"
       curl -sL "$BASE/SweiSpringSugarCJKtc-Regular.woff2" -o reg.woff2
       curl -sL "$BASE/SweiSpringSugarCJKtc-Bold.woff2"    -o bold.woff2
    2. python3 subset-font.py        # 產生 subset_chars.txt
    3. pyftsubset reg.woff2  --text-file=subset_chars.txt --flavor=woff2 \
         --output-file=SweiSpringSugar-Regular.subset.woff2 \
         --no-hinting --desubroutinize --drop-tables+=GSUB,GPOS,GDEF
       pyftsubset bold.woff2 --text-file=subset_chars.txt --flavor=woff2 \
         --output-file=SweiSpringSugar-Bold.subset.woff2 \
         --no-hinting --desubroutinize --drop-tables+=GSUB,GPOS,GDEF
    4. 複製兩個 .subset.woff2 到 assets/fonts/
"""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
DATA_JS = os.path.join(HERE, "..", "data.js")

# 1) Big5 全字集（level1 常用 + level2 次常用）— 台灣姓名用字幾乎全涵蓋
big5 = set()
for hi in range(0x81, 0xFF):
    for lo in list(range(0x40, 0x7F)) + list(range(0xA1, 0xFF)):
        try:
            ch = bytes([hi, lo]).decode("big5")
            if ch.strip():
                big5.add(ch)
        except Exception:
            pass

# 2) data.js 內所有字（評語庫、指標名／級距、樂器名等靜態文字）
data = open(DATA_JS, encoding="utf-8").read()

# 3) 報告硬編字串 ＋ 常用標點 ＋ ASCII
extra = "四象限適性量表 四項樂器適性分數 分推薦老師建議優勢偏愛分配已完成尚無紀錄總分 ％%‧・．，、。！？：；「」『』（）〈〉《》〔〕—…～－·　"
ascii_ = "".join(chr(c) for c in range(0x20, 0x7F))

chars = {c for c in (big5 | set(data) | set(extra) | set(ascii_)) if ord(c) >= 0x20}

out = os.path.join(HERE, "subset_chars.txt")
with open(out, "w", encoding="utf-8") as f:
    f.write("".join(sorted(chars)))
print(f"字集總數: {len(chars)}（其中 Big5: {len(big5)}）→ {out}")
