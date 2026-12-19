export const papers = [
  {
    slug: 'npc-dialogue', lang: 'ja', date: '2026/09',
    conference: '日本ソフトウェア科学会 第43回大会',
    source: 'JSSST · PDF',
    abstract: {
      'zh-CN': '给定同一组人格参数，换一个大语言模型，游戏角色还会表现出相同的性格吗？我们用日语版十项人格量表（TIPI-J）描述 NPC 的五维人格，统一对话提示、场景和评判方法，让 DeepSeek、Gemini 和 Claude 各完成 100 组实验。按 15 轮对话评判每个角色，再对五个角色的一致率取平均值。三个模型的结果分别为 81%、86% 和 89%。在这组场景中，相同的人格设定在不同模型上的保持程度有所差异。',
      en: 'How consistently do language models portray the same game character? We encoded five personality traits with the Japanese Ten-Item Personality Inventory (TIPI-J) and held prompts, scenarios and evaluation criteria constant. Across 100 trials per model, we evaluated each character over 15 turns. The mean consistency rates across five characters were 81% for DeepSeek, 86% for Gemini and 89% for Claude. In these scenarios, the choice of model affected how reliably characters maintained their intended traits.',
      ja: '同じ人格設定を与えたゲームNPCの対話を、生成モデル間で比較した。日本語版Ten Item Personality Inventory（TIPI-J）で五つの人格特性を数値化し、プロンプト、場面、評価基準を統一した。各モデルで100回ずつ実験した結果、15ターンの対話に基づく5人のNPCの平均人格一致率はDeepSeekで81%、Geminiで86%、Claudeで89%だった。今回の条件では、人格表現の一貫性にモデル間の差が見られた。'
    },
    title: 'TIPI-Jに基づく大規模言語モデルを用いたゲームNPC人格対話生成に関する研究',
    venue: 'JSSST 2026 · 7a-1-R / 4-P', authors: ['高 信哲', '小林 篤史'],
    url: 'https://jssst.or.jp/files/user/taikai/2026/papers/7a-1-R.pdf'
  },
  {
    slug: 'npc-tipi', lang: 'ja', date: '2026/03',
    conference: '情報処理学会 第88回全国大会',
    source: 'IPSJ · 5V-03',
    abstract: {
      'zh-CN': '游戏中的许多非玩家角色面对同一件事时会给出相似的回答。为了让更多角色拥有可区分的性格，我们用十项人格量表（TIPI）把五大人格特征转化为数值，再为不同 NPC 生成多组人格参数。初步评估表明，这种方法有望以较低的计算成本为对话生成提供多样的人格设定。',
      en: 'When many game characters react alike, it becomes difficult to tell them apart. We used the Ten-Item Personality Inventory (TIPI) to represent the Big Five traits numerically and generate a distribution of personality profiles for NPC dialogue. An initial evaluation suggests that this approach can supply varied character profiles at a low computational cost.',
      ja: 'ゲーム内で多数のNPCが似た反応を示すという課題に対し、Ten Item Personality Inventory（TIPI）を使って五つの人格特性を数値化した。キャラクターごとに異なる特性の組み合わせを生成し、その分布を評価した。初期評価から、計算負荷を抑えながら対話生成に多様な人格設定を与えられる可能性が示された。'
    },
    title: 'ゲームNPC対話生成のためのTIPIを用いたパーソナリティモデルの基礎検討',
    venue: 'IPSJ 2026 · 5V-03', authors: ['高 信哲', '小林 篤史'],
    url: 'https://www.ipsj.or.jp/event/taikai/88/WEB/data/pdf/5V-03.html'
  },
  {
    slug: 'upod-platform', lang: 'en', date: '2023', pages: [825, 830],
    conference: 'IEEE Cyber Science and Technology Congress (CyberSciTech)',
    source: 'IEEE Xplore', url: 'https://ieeexplore.ieee.org/document/10361378/',
    abstract: {
      'zh-CN': '当传感器数据分散在不同服务中，用户如何在自己的存储空间里统一管理和分享这些记录？我们设计并实现了个人在线数据存储系统 UPOD，用 ActivityPub 协议在分布式节点间交换物联网数据。论文从系统架构和数据流出发，介绍设备数据如何进入个人存储空间，以及节点之间如何共享数据。',
      en: 'IoT devices often send their readings to separate services. We designed and implemented a personal online datastore (UPOD) that collects IoT data and uses ActivityPub to exchange records across decentralized nodes. The paper describes the architecture and follows the data flow from collection in a personal store to sharing between nodes.',
      ja: '複数のサービスに分散したIoT機器の記録を個人で管理するため、オンラインデータストアUPODを設計・実装した。各ノード間でのデータ交換にはActivityPubを採用した。システム構成を示し、機器のデータを個人のストアに集約して別のノードと共有するまでの流れを述べる。'
    },
    title: 'Design and Implementation of a UPOD for Decentralized IoT Data Platform Based on the ActivityPub Protocol',
    venue: 'IEEE CyberSciTech 2023', authors: ['Yunhao Ni', 'Tao Zhou', 'Xinzhe Gao', 'Hong Chen']
  },
  {
    slug: 'smart-home', lang: 'en', date: '2023', pages: [56, 62],
    conference: 'IEEE Cyber Science and Technology Congress (CyberSciTech)',
    source: 'IEEE Xplore', url: 'https://ieeexplore.ieee.org/document/10361296/',
    abstract: {
      'zh-CN': '以智能家居为例，我们研究如何将家庭设备的记录汇集到个人在线数据存储系统 UPOD，并与其他节点共享。原型通过 Home Assistant 接入多种设备，借助 API 汇集读数，再由 UPOD 使用 ActivityPub 传递数据。论文展示了从家庭设备采集到跨节点共享的完整流程。',
      en: 'We studied how a household can gather readings from several smart devices and share them through a personal online datastore (UPOD). The prototype connects devices through Home Assistant, collects their readings via an API and uses ActivityPub to share data between nodes. The paper traces this process from device integration to data exchange.',
      ja: 'スマートホームを対象に、家庭内の複数の機器から記録を集め、個人のオンラインデータストアUPODを介して共有する方法を検討した。試作システムではHome Assistantで機器を接続し、API経由で測定値を集約した。さらにActivityPubを利用して、家庭内でのデータ取得からノード間の共有までの流れを示した。'
    },
    title: 'Smart Home Integration and Data Sharing with ActivityPub and UPOD',
    venue: 'IEEE CyberSciTech 2023', authors: ['Tao Zhou', 'Yunhao Ni', 'Xinzhe Gao', 'Hong Chen']
  }
]
