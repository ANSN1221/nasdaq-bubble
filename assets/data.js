window.HUANPO_DATA = {
  indices: {
    nasdaq100: {
      name: "纳斯达克100",
      region: "美国",
      exchange: "纳斯达克市场",
      weighting: "调整后市值加权",
      constituents: "100 家非金融类公司",
      currency: "美元",
      session: "纽约时间 09:30–16:00",
      sector: "科技与成长型公司权重通常较高",
      reading: "前几大权重公司合起来，是否已经决定了指数的大部分方向？",
      officialUrl: "https://www.nasdaq.com/products/global-indexes/nasdaq-100"
    },
    nikkei225: {
      name: "日经225",
      region: "日本",
      exchange: "东京证券交易所",
      weighting: "价格加权",
      constituents: "225 家代表性公司",
      currency: "日元",
      session: "东京时间 09:00–11:30、12:30–15:30",
      sector: "制造、消费与科技并存",
      reading: "这次变化是多数公司变了，还是少数高价股把平均数抬高了？",
      officialUrl: "https://indexes.nikkei.co.jp/en/nkave/index/profile?idx=nk225"
    }
  },
  quiz: [
    {
      question: "哪一个指数采用价格加权？",
      options: ["纳斯达克100", "日经225"],
      answer: 1,
      explanation: "日经225是价格加权指数，股价越高的成分股，单位价格变化对指数的影响通常越大。"
    },
    {
      question: "人民币投资者看海外指数时，还需要单独理解什么？",
      options: ["只看指数涨跌就够了", "汇率变化也会影响折算后的人民币结果", "指数点位越高，收益一定越高"],
      answer: 1,
      explanation: "以人民币衡量海外资产时，指数本身的变化和计价货币对人民币的变化会共同影响结果。"
    },
    {
      question: "“日经225点位比另一个指数高”，能直接说明它更贵吗？",
      options: ["能，点位就是价格", "不能，不同指数的编制与除数不同", "只在周末不能"],
      answer: 1,
      explanation: "不同指数的起始点位、加权方法与除数调整不同，点位高低不能脱离编制规则直接比较。"
    }
  ],
  presets: [
    { market: -10, fx: 0, label: "温和回撤" },
    { market: -20, fx: -5, label: "典型压力" },
    { market: -35, fx: -10, label: "极端压力" },
    { market: -50, fx: -15, label: "深度冲击" }
  ]
};
