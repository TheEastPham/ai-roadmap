/* Toàn bộ nội dung lộ trình. Chép từ roadmap.md (26/12/2026). Sửa nội dung tại đây. */
(function (root) {
  "use strict";

  const SRC = {
    eep: "https://www.everyexamprep.com/exams/claude-certified-architect-foundations",
    tc: "https://trainingcamp.com/articles/claude-certifications-explained-all-four-anthropic-exams-costs-and-who-can-take-them/",
    aws: "https://docs.aws.amazon.com/aws-certification/latest/ai-professional-01/ai-professional-01.html",
    oreilly: "https://www.oreilly.com/library/view/designing-data-intensive-applications/9781098119058/preface01.html",
    cloudthat: "https://www.cloudthat.com/resources/blog/aws-certified-generative-ai-developer-professional"
  };

  const learn = (id, start, title, content, ddia, practice, gate) =>
    ({ id, stageId: 1, type: "learn", start, title, content, ddia, practice, gate });
  const claude = (id, start, domains, weight, practice) =>
    ({ id, stageId: 2, type: "exam", start, title: domains, domains, weight, practice });
  const aws = (id, start, domains, weight, practice, shared) =>
    ({ id, stageId: 3, type: "exam", start, title: domains, domains, weight, practice, sharedWith: shared || null });

  const data = {
    meta: {
      title: "Lộ trình AI cho Backend Leader 2027",
      asOf: "2026-12-26",
      intro: "Tám tuần đầu học lại nền tảng, sau đó thi Claude Certified Architect vào cuối tháng 3 và AWS Generative AI Developer vào cuối tháng 5/2027. Lịch giả định 6 giờ mỗi tuần.",
      mockNote: "Mốc 80% là ngưỡng an toàn tự đặt, không phải điểm đỗ chính thức."
    },
    method: {
      principle: "Chỉ tính là “đã biết” khi giải thích được không cần tài liệu và có thứ chạy được để chứng minh.",
      steps: [
        { time: "30 phút đầu", text: "tự trả lời câu hỏi qua cửa của tuần, chưa đọc gì. Ghi lại chỗ sai." },
        { time: "2,5 giờ", text: "đọc AI Engineering và chương DDIA tương ứng." },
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
      { id: "cloud", text: "Xác định cloud team đang dùng" },
      { id: "project", text: "Chọn dự án xuyên suốt và xin phép dùng dữ liệu" },
      { id: "books", text: "Có AI Engineering và DDIA bản 2" },
      { id: "time", text: "Khóa lịch 6 giờ mỗi tuần" }
    ],
    stages: [
      {
        id: 1, title: "Nền tảng", period: "28/12/2026 – 28/2/2027, nghỉ Tết 8–14/2",
        exitCondition: "Một agent chạy thật, có bộ eval và trace",
        notes: [
          "DDIA là Designing Data-Intensive Applications, bản 2. Evaluation đứng trước RAG và agent, vì không đo được thì không biết thay đổi nào tốt hơn.",
          "DDIA chương 6, 7, 13 và 14 để dành cho chặng 4."
        ]
      },
      {
        id: 2, title: "Claude Certified Architect", period: "1/3 – 4/4/2027", examId: "claude",
        exitCondition: "Thi thử đạt 80% trở lên, hai lần liên tiếp",
        notes: [
          "⚠️ Chỉ người làm tại tổ chức thuộc Claude Partner Network mới đăng ký được, và phải dùng email công ty đã được công nhận. Hãy hỏi công ty ngay trong tuần 1, vì riêng việc thêm tên miền email có thể mất 7–10 ngày.",
          "Nếu công ty chưa là partner: vẫn học các khóa miễn phí của Anthropic Academy để lấy chứng nhận hoàn thành, rồi chuyển sang chặng 3 sớm hơn. Chứng nhận này không thay cho chứng chỉ."
        ]
      },
      {
        id: 3, title: "AWS Generative AI Developer", period: "5/4 – 30/5/2027", examId: "aws",
        exitCondition: "Thi thử đạt 80% trở lên, hai lần liên tiếp",
        notes: [
          "Chặng này đáng làm nhất khi team dùng AWS hoặc bạn không thi được chứng chỉ của Claude. Nếu công ty dùng cloud khác và bạn đã đỗ chặng 2, hãy cân nhắc bỏ qua để dồn thời gian cho dự án.",
          "Đặt cảnh báo ngân sách AWS trước khi thực hành, và xóa tài nguyên sau mỗi buổi.",
          "Nếu chưa từng làm với AWS, hãy thêm 4–6 tuần học IAM, Lambda, S3 và CloudWatch."
        ]
      },
      { id: 4, title: "Đào sâu", period: "Từ tháng 6/2027", exitCondition: "Xem lại mỗi quý", notes: [] }
    ],
    weeks: [
      learn("w1", "2026-12-28", "LLM cơ bản",
        "token, context, sampling, structured output, chi phí",
        "DDIA chương 1: trade-off kiến trúc",
        "gọi API 50 lần cho một việc, ghi lại chi phí, độ trễ và số lần sai định dạng",
        "vì sao cùng một prompt cho kết quả khác nhau, và hệ thống của bạn xử lý điều đó ở đâu?"),
      learn("w2", "2027-01-04", "Evaluation, phần 1",
        "định nghĩa “đúng”, bộ ca kiểm thử, chỉ số theo từng loại việc",
        "DDIA chương 2: percentile, độ tin cậy, khả năng mở rộng",
        "gán nhãn tay 30 ca thật, gồm cả ca khó và ca phải từ chối",
        "vì sao độ chính xác trung bình 90% vẫn có thể không dùng được?"),
      learn("w3", "2027-01-11", "Evaluation, phần 2",
        "dùng LLM chấm điểm, thiên lệch của nó, regression test",
        "DDIA chương 3: event sourcing, áp dụng để lưu trace như chuỗi sự kiện bất biến",
        "so điểm LLM chấm với điểm người chấm, rồi đưa bộ eval vào CI",
        "khi nào không nên tin LLM chấm điểm?"),
      learn("w4", "2027-01-18", "RAG, phần tìm kiếm",
        "embedding, chunking, tìm theo từ khóa, theo vector và kết hợp",
        "DDIA chương 4: B-tree, LSM-tree, full-text, vector index",
        "so ba cách tìm trên cùng bộ câu hỏi, đo recall@5",
        "khi nào tìm theo từ khóa thắng vector?"),
      learn("w5", "2027-01-25", "RAG hoàn chỉnh",
        "rerank, trích nguồn, phân quyền tài liệu, cập nhật index",
        "DDIA chương 12: change data capture. Đọc lướt chương 11",
        "tách điểm tìm kiếm khỏi điểm trả lời, rồi thử sửa và xóa một tài liệu gốc",
        "câu trả lời sai là do tìm sai hay do sinh sai, và bạn chứng minh bằng gì?"),
      learn("w6", "2027-02-01", "Agent cơ bản",
        "workflow so với agent, vòng lặp, thiết kế tool, MCP",
        "DDIA chương 5: schema evolution, durable execution",
        "giải cùng một việc bằng workflow cố định và bằng agent, so chất lượng với chi phí",
        "việc nào của team không nên dùng agent?"),
      { id: "tet", stageId: 1, type: "break", start: "2027-02-08", title: "Nghỉ Tết",
        note: "Tuần đệm, dùng để học bù nếu có tuần chưa qua cửa." },
      learn("w7", "2027-02-15", "Agent chịu lỗi",
        "retry, timeout, giới hạn bước và chi phí, prompt injection, sandbox",
        "DDIA chương 8 và 9: transaction, lỗi từng phần",
        "tắt tiến trình giữa chừng và cho tool lỗi, rồi kiểm tra không có hành động nào bị lặp",
        "agent bị timeout sau khi gọi API ghi dữ liệu thì làm gì tiếp?"),
      learn("w8", "2027-02-22", "Nhiều agent và vận hành",
        "điều phối, quyền tối thiểu, observability, điểm cần người duyệt",
        "DDIA chương 10: consistency, consensus",
        "cho 3–5 người trong team dùng thử một tuần, theo dõi lỗi và chi phí",
        "tỷ lệ đúng, chi phí mỗi tác vụ, và ai phát hiện khi agent sai?"),

      claude("c1", "2027-03-01", "Kiến trúc và điều phối agent", "27%", "Vẽ lại kiến trúc dự án, nêu lý do từng lựa chọn"),
      claude("c2", "2027-03-08", "Cấu hình và quy trình Claude Code", "20%", "Chuẩn hóa CLAUDE.md, quyền và CI cho một repo"),
      claude("c3", "2027-03-15", "Tool và MCP", "18%", "Viết một MCP server nhỏ, có xử lý lỗi"),
      claude("c4", "2027-03-22", "Prompt và structured output (20%), context (15%)", "35%", "Ép schema, thử hội thoại dài, thi thử lần 1"),
      claude("c5", "2027-03-29", "Ôn tập và thi", "–", "Sửa chỗ sai, thi thử lần 2, thi thật"),

      aws("a1", "2027-04-05", "Tích hợp model, dữ liệu, tuân thủ", "31%", "Chuyển phần RAG của dự án sang Bedrock", "5/4 và 12/4"),
      aws("a2", "2027-04-12", "Tích hợp model, dữ liệu, tuân thủ", "31%", "Chuyển phần RAG của dự án sang Bedrock", "5/4 và 12/4"),
      aws("a3", "2027-04-19", "Triển khai và tích hợp", "26%", "Chạy agent trên AWS, nối với một API có sẵn", "19/4 và 26/4"),
      aws("a4", "2027-04-26", "Triển khai và tích hợp", "26%", "Chạy agent trên AWS, nối với một API có sẵn", "19/4 và 26/4"),
      aws("a5", "2027-05-03", "An toàn, bảo mật, quản trị", "20%", "IAM tối thiểu, guardrail, audit log"),
      aws("a6", "2027-05-10", "Tối ưu vận hành (12%), kiểm thử và xử lý lỗi (11%)", "23%", "Dashboard chi phí, chạy lại bộ eval"),
      aws("a7", "2027-05-17", "Thi thử", "–", "Hai đề đầy đủ, phân tích từng câu sai"),
      aws("a8", "2027-05-24", "Ôn tập và thi", "–", "Chỉ ôn chỗ yếu")
    ],
    exams: [
      {
        id: "claude", name: "Claude Certified Architect – Foundations", examWeekId: "c5",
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
        id: "aws", name: "AWS Generative AI Developer – Professional (AIP-C01)", examWeekId: "a8",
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
        "Mỗi quý: xem lại lộ trình, đọc một chương DDIA còn lại",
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
