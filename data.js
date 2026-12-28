/* Toàn bộ nội dung lộ trình. Gốc: roadmap.md (26/12/2026), đổi sang bản tập trung thi Claude Certified Architect (27/12/2026),
   thay tuần RAG bằng tuần Context (28/12/2026).
   Sửa nội dung tại đây. Giữ nguyên id của tuần: dữ liệu đã lưu gắn theo id. */
(function (root) {
  "use strict";

  const SRC = {
    eep: "https://www.everyexamprep.com/exams/claude-certified-architect-foundations",
    tc: "https://trainingcamp.com/articles/claude-certifications-explained-all-four-anthropic-exams-costs-and-who-can-take-them/",
    aws: "https://docs.aws.amazon.com/aws-certification/latest/ai-professional-01/ai-professional-01.html",
    oreilly: "https://www.oreilly.com/library/view/designing-data-intensive-applications/9781098119058/preface01.html",
    cloudthat: "https://www.cloudthat.com/resources/blog/aws-certified-generative-ai-developer-professional"
  };

  const learn = (id, no, start, title, examDomain, content, read, practice, gate, extra) =>
    ({ id, no, stageId: 1, type: "learn", start, title, examDomain, content, read, practice, gate, ...extra });
  const exam = (id, start, title, practice) => ({ id, stageId: 2, type: "exam", start, title, practice });

  const data = {
    meta: {
      title: "Lộ trình thi Claude Certified Architect",
      asOf: "2026-12-27",
      intro: "Bảy tuần học theo miền thi, sau đó thi thử và thi Claude Certified Architect trong tuần 1/3 – 7/3/2027. Lịch giả định 6 giờ mỗi tuần.",
      mockNote: "Mốc 80% là ngưỡng an toàn tự đặt, không phải điểm đỗ chính thức."
    },
    method: {
      principle: "Chỉ tính là “đã biết” khi giải thích được không cần tài liệu và có thứ chạy được để chứng minh.",
      steps: [
        { time: "30 phút đầu", text: "tự trả lời câu hỏi qua cửa của tuần, chưa đọc gì. Ghi lại chỗ sai." },
        { time: "2,5 giờ", text: "đọc theo mục “Đọc” của tuần." },
        { time: "2,5 giờ", text: "làm bài thực hành trên cùng một dự án." },
        { time: "30 phút cuối", text: "trả lời lại câu hỏi, rồi giảng cho một người trong team." }
      ],
      notes: [
        "Nếu đúng hết ngay từ đầu, bỏ phần đọc nhưng vẫn làm bài thực hành. Nếu chưa qua cửa, học lại tuần đó thay vì đi tiếp.",
        "Dự án xuyên suốt nên nhỏ và có thật, ví dụ agent trả lời câu hỏi từ tài liệu nội bộ hoặc phân loại lỗi. Chỉ dùng dữ liệu công ty cho phép."
      ]
    },
    firstWeekTasks: [
      { id: "partner", text: "Hỏi công ty có thuộc Claude Partner Network không" },
      { id: "project", text: "Chọn dự án xuyên suốt và xin phép dùng dữ liệu" },
      { id: "academy", text: "Vào được Claude Academy (academy.claude.com) và mở khóa về Claude API" },
      { id: "time", text: "Khóa lịch 6 giờ mỗi tuần" }
    ],
    stages: [
      {
        id: 1, title: "Nền tảng cho kỳ thi", period: "28/12/2026 – 21/2/2027, nghỉ Tết 8–14/2",
        exitCondition: "Một agent chạy thật, có bộ eval và trace",
        notes: [
          "Evaluation đứng trước agent, vì không đo được thì không biết thay đổi nào tốt hơn.",
          "Nguồn chính là Claude Academy và tài liệu của Anthropic. Sách chỉ để đọc thêm; số trang là trang trong file PDF.",
          "AI Engineering (Chip Huyen) nên có nhưng không bắt buộc, tìm được thì đọc thêm."
        ]
      },
      {
        id: 2, title: "Ôn và thi", period: "22/2 – 7/3/2027", examId: "claude",
        exitCondition: "Thi thử đạt 80% trở lên, hai lần liên tiếp. Chưa đạt thì lùi 1–2 tuần",
        notes: [
          "⚠️ Chỉ người làm tại tổ chức thuộc Claude Partner Network mới đăng ký được, và phải dùng email công ty đã được công nhận. Hãy hỏi công ty ngay trong tuần 1, vì riêng việc thêm tên miền email có thể mất 7–10 ngày.",
          "Đến 14/2 vẫn chưa xác nhận được thì quay về lộ trình cũ (học tiếp chặng AWS)."
        ]
      },
      {
        id: 3, title: "AWS Generative AI Developer (hoãn)", period: "Hoãn, quyết định lại sau khi thi Claude", examId: "aws",
        exitCondition: "Chưa áp dụng",
        notes: []
      },
      {
        id: 4, title: "Đào sâu", period: "Từ tháng 6/2027", exitCondition: "Xem lại mỗi quý",
        notes: [
          "RAG, để sau kỳ thi vì nằm ngoài năm miền thi: embedding, chunking, tìm theo từ khóa, theo vector và kết hợp, trích nguồn. Đọc Mastering of RAG. Thực hành: so ba cách tìm trên cùng bộ câu hỏi, đo recall@5.",
          "Để sau RAG: rerank, phân quyền tài liệu, cập nhật index; cho 3–5 người trong team dùng thử một tuần.",
          "DDIA là Designing Data-Intensive Applications, để sau kỳ thi. Số chương theo bản 1: chương 1 (percentile, độ tin cậy, khả năng mở rộng), 3 (B-tree, LSM-tree, full-text), 4 (schema evolution), 7 và 8 (transaction, lỗi từng phần), 5 và 6 (replication, partitioning), 9 (consistency, consensus), 10 đến 12 (batch, stream gồm change data capture và event sourcing, tương lai của hệ dữ liệu)."
        ]
      }
    ],
    weeks: [
      learn("w1", 1, "2026-12-28", "LLM, prompt và structured output",
        "Prompt và structured output (20%)",
        "token, sampling, few-shot, structured output, kiểm tra rồi thử lại, chi phí",
        "Claude Academy: khóa về Claude API. Đọc thêm: Prompt Engineering for LLMs, chương 1–4 (tr. 19–102), đọc lướt",
        "gọi API 50 lần cho một việc, ghi lại chi phí, độ trễ và số lần sai định dạng. Ép schema",
        "vì sao cùng một prompt cho kết quả khác nhau, và hệ thống của bạn xử lý điều đó ở đâu?"),
      learn("w2", 2, "2027-01-04", "Evaluation",
        "Không phải một miền thi riêng, nhưng cần để đo các tuần sau",
        "định nghĩa “đúng”, bộ ca kiểm thử, dùng LLM chấm điểm và thiên lệch của nó, regression test",
        "Phần evaluation trong tài liệu Claude. Đọc thêm: LLM Evaluation Guide, tr. 29–35 và 43–49",
        "gán nhãn tay 30 ca thật, gồm cả ca khó và ca phải từ chối",
        "vì sao độ chính xác trung bình 90% vẫn có thể không dùng được?"),
      learn("ctx", 3, "2027-01-11", "Context và độ tin cậy",
        "Context (15%)",
        "giới hạn context, hội thoại dài, tóm tắt và chọn lọc thông tin, prompt caching, dẫn nguồn, khi nào chuyển cho người",
        "Phần context trong tài liệu Claude. Đọc thêm: Prompt Engineering for LLMs, chương 5–7 (tr. 105–184)",
        "chạy một hội thoại dài tới khi model quên thông tin ban đầu, thử hai cách giữ context rồi đo lại bằng bộ ca của tuần 2",
        "khi context sắp đầy, giữ gì, bỏ gì, và làm sao biết bỏ như vậy không làm sai câu trả lời?",
        { proposedGate: true }),
      learn("cc", 4, "2027-01-18", "Claude Code",
        "Cấu hình và quy trình Claude Code (20%)",
        "cấu hình và quy trình Claude Code",
        "Claude Academy: khóa về Claude Code",
        "chuẩn hóa CLAUDE.md, quyền và CI cho một repo",
        "quy tắc nào nên ghi trong CLAUDE.md, quy tắc nào phải ép bằng quyền hoặc CI, và vì sao?",
        { proposedGate: true }),
      learn("mcp", 5, "2027-01-25", "Tool và MCP",
        "Tool và MCP (18%)",
        "thiết kế tool, MCP",
        "Claude Academy: khóa về MCP. Đọc thêm: AI Engineering (bản Daily Dose of Data Science), từ tr. 265",
        "viết một MCP server nhỏ, có xử lý lỗi",
        "khi tool lỗi, nó cần trả về gì để model biết làm gì tiếp?",
        { proposedGate: true }),
      learn("w6", 6, "2027-02-01", "Agent cơ bản",
        "Kiến trúc và điều phối agent (27%)",
        "workflow so với agent, vòng lặp",
        "Building Effective Agents (Anthropic). Đọc thêm: Prompt Engineering for LLMs, chương 8–9 (từ tr. 187); Multi-Agent Systems, chương 2 (tr. 33–60)",
        "giải cùng một việc bằng workflow cố định và bằng agent, so chất lượng với chi phí",
        "việc nào của team không nên dùng agent?"),
      { id: "tet", stageId: 1, type: "break", start: "2027-02-08", title: "Nghỉ Tết",
        note: "Tuần đệm, dùng để học bù nếu có tuần chưa qua cửa." },
      learn("w7", 7, "2027-02-15", "Agent chịu lỗi và nhiều agent",
        "Kiến trúc và điều phối agent (27%)",
        "retry, timeout, giới hạn bước và chi phí, prompt injection, điều phối, quyền tối thiểu, điểm cần người duyệt",
        "Tài liệu Claude Agent SDK. Đọc thêm: Multi-Agent Systems, chương 4 (tr. 87–115)",
        "tắt tiến trình giữa chừng và cho tool lỗi, rồi kiểm tra không có hành động nào bị lặp. Vẽ lại kiến trúc dự án, nêu lý do từng lựa chọn",
        "agent bị timeout sau khi gọi API ghi dữ liệu thì làm gì tiếp?"),

      exam("m1", "2027-02-22", "Thi thử lần 1", "Thi thử lần 1, sửa chỗ sai"),
      exam("m2", "2027-03-01", "Thi thử lần 2 và thi thật", "Thi thử lần 2, thi thật")
    ],
    exams: [
      {
        id: "claude", name: "Claude Certified Architect – Foundations", examWeekId: "m2",
        info: [
          "$125 mỗi lần thi, 60 câu trong 120 phút, đạt từ 720/1.000",
          "Thi bằng tiếng Anh hoặc tiếng Nhật",
          "Hiệu lực 12 tháng, gia hạn đúng hạn thì miễn phí",
          "Trượt lần đầu phải chờ 14 ngày",
          "Khuyến nghị có ít nhất 6 tháng làm việc với Claude API, Agent SDK, Claude Code và MCP"
        ],
        warning: "Thông tin kỳ thi Claude lấy từ trang bên thứ ba, nên hãy đối chiếu với Anthropic trước khi trả phí.",
        domains: [
          { name: "Kiến trúc và điều phối agent", weight: 27 },
          { name: "Cấu hình và quy trình Claude Code", weight: 20 },
          { name: "Tool và MCP", weight: 18 },
          { name: "Prompt và structured output", weight: 20 },
          { name: "Context", weight: 15 }
        ],
        sources: [{ label: "EveryExamPrep", url: SRC.eep }, { label: "Training Camp", url: SRC.tc }]
      },
      {
        id: "aws", name: "AWS Generative AI Developer – Professional (AIP-C01)", examWeekId: null, postponed: true,
        info: [
          "75 câu, trong đó 65 câu tính điểm, đạt từ 750/1.000",
          "180 phút, khoảng $300. Xem lại giá trên trang AWS trước khi đăng ký",
          "AWS khuyến nghị 2 năm làm ứng dụng production và 1 năm thực hành GenAI"
        ],
        warning: "Thời lượng và giá lấy từ CloudThat, chỉ xem qua kết quả tìm kiếm.",
        domains: [
          { name: "Tích hợp model, dữ liệu, tuân thủ", weight: 31 },
          { name: "Triển khai và tích hợp", weight: 26 },
          { name: "An toàn, bảo mật, quản trị", weight: 20 },
          { name: "Tối ưu vận hành", weight: 12 },
          { name: "Kiểm thử và xử lý lỗi", weight: 11 }
        ],
        sources: [{ label: "Đề cương AWS", url: SRC.aws }, { label: "CloudThat", url: SRC.cloudthat }]
      }
    ],
    afterCerts: {
      intro: "Công cụ đổi theo tháng, còn năng lực thiết kế, đo lường và kiểm soát hệ thống thì bền hơn. Từ tháng 6/2027, mỗi quý chọn một hướng đào sâu:",
      directions: [
        "Nền tảng agent cho team: quyền, sandbox, trace và chi phí dùng chung",
        "Chất lượng AI: bộ eval chuẩn cho nhiều sản phẩm",
        "Dẫn dắt: quy trình review code do AI viết, đào tạo thành viên"
      ],
      rhythm: [
        "Mỗi tuần: 1 giờ đọc tin, chỉ thử thứ giải được vấn đề đang có",
        "Mỗi tháng: chạy bộ eval với model mới, đổi khi số liệu tốt hơn",
        "Mỗi quý: xem lại lộ trình, đọc một chương DDIA",
        "Tháng 2/2028: gia hạn chứng chỉ Claude trước khi hết 12 tháng, nếu còn cần"
      ]
    },
    sourcesNote: "Tra cứu ngày 26/12/2026.",
    sources: [
      { label: "Đề cương AIP-C01, AWS", url: SRC.aws },
      { label: "Claude Certified Architect – Foundations, EveryExamPrep", url: SRC.eep },
      { label: "Các chứng chỉ Claude, Training Camp", url: SRC.tc },
      { label: "Mục lục DDIA bản 2, O’Reilly", url: SRC.oreilly },
      { label: "Thời lượng và giá AIP-C01: CloudThat (chỉ xem qua kết quả tìm kiếm)", url: SRC.cloudthat }
    ]
  };

  if (typeof module !== "undefined" && module.exports) module.exports = data;
  else root.ROADMAP = data;
})(this);
