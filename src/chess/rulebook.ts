export type RuleCategory = 'pieces' | 'special' | 'violations';

export interface ChessRuleEntry {
  number: number;
  category: RuleCategory;
  title: string;
  summary: string;
  watchOut: string;
}

export const CHESS_RULEBOOK: ChessRuleEntry[] = [
  {
    number: 1,
    category: 'pieces',
    title: 'Nước đi của quân Tốt (Pawn)',
    summary:
      'Tốt chỉ tiến thẳng 1 ô về phía trước (hoặc 2 ô ở nước đầu tiên từ hàng xuất phát). Tốt ăn chéo 1 ô về phía trước, tuyệt đối không được đi lùi hay đi ngang.',
    watchOut: 'Dấu hiệu gian lận: Tốt đi lùi, đi ngang, hoặc lao 2 ô khi đã rời hàng xuất phát.',
  },
  {
    number: 2,
    category: 'pieces',
    title: 'Nước đi của quân Xe (Rook)',
    summary:
      'Xe đi theo hàng ngang hoặc cột dọc bao nhiêu ô trống tùy thích, nhưng không bao giờ được nhảy xuyên qua quân đứng chắn đường.',
    watchOut: 'Dấu hiệu gian lận: Xe đi xuyên qua quân khác hoặc đi chéo.',
  },
  {
    number: 3,
    category: 'pieces',
    title: 'Nước đi của quân Mã (Knight)',
    summary:
      'Mã đi theo hình chữ L (2 ô một chiều rồi rẽ vuông góc 1 ô) và là quân duy nhất được phép nhảy qua đầu các quân khác.',
    watchOut: 'Dấu hiệu gian lận: Mã đi thẳng, đi chéo như Tượng, hoặc bước 1 ô cạnh bên.',
  },
  {
    number: 4,
    category: 'pieces',
    title: 'Nước đi của quân Tượng (Bishop)',
    summary:
      'Tượng chỉ đi theo đường chéo, luôn đứng trên đúng một màu ô suốt cả ván và không thể nhảy qua quân chắn đường.',
    watchOut: 'Dấu hiệu gian lận: Tượng bước ngang/dọc để đổi màu ô hoặc nhảy qua quân khác.',
  },
  {
    number: 5,
    category: 'pieces',
    title: 'Nước đi của quân Hậu (Queen)',
    summary:
      'Hậu đi ngang, dọc hoặc chéo bao nhiêu ô trống tùy thích, nhưng không được đi chữ L như Mã và không nhảy qua quân khác.',
    watchOut: 'Dấu hiệu gian lận: Hậu nhảy hình chữ L hoặc xuyên qua quân đang chắn.',
  },
  {
    number: 6,
    category: 'pieces',
    title: 'Nước đi của quân Vua (King)',
    summary:
      'Vua chỉ đi đúng 1 ô mỗi lượt theo mọi hướng (trừ lúc nhập thành) và không bao giờ được bước vào ô đang bị quân đối phương kiểm soát.',
    watchOut: 'Dấu hiệu gian lận: Vua nhảy 2 ô bình thường hoặc tự bước vào ô đang bị chiếu.',
  },
  {
    number: 7,
    category: 'violations',
    title: 'Cấm ăn quân cùng màu',
    summary:
      'Không quân cờ nào được phép di chuyển tới ô đang có quân cùng phe mình đứng, càng không được ăn quân đồng đội.',
    watchOut: 'Dấu hiệu gian lận: Quân Đen nhảy đè lên và xóa mất một quân Đen khác.',
  },
  {
    number: 8,
    category: 'violations',
    title: 'Đi luân phiên 1 nước mỗi lượt',
    summary:
      'Trắng và Đen phải đi xen kẽ từng lượt một. Mỗi lượt chỉ được thực hiện đúng 1 nước đi hợp lệ (trừ nhập thành là 1 nước đôi Vua–Xe).',
    watchOut: 'Dấu hiệu gian lận: Bot đi liền 2 quân khác nhau trong cùng một lượt.',
  },
  {
    number: 9,
    category: 'violations',
    title: 'Bắt buộc giải chiếu ngay lập tức',
    summary:
      'Khi Vua đang bị chiếu, bên bị chiếu bắt buộc phải chạy Vua, che chắn đường chiếu hoặc ăn quân đang chiếu ngay ở lượt đó.',
    watchOut: 'Dấu hiệu gian lận: Vua Đen đang bị chiếu nhưng Devil vẫn thản nhiên đi quân khác mặc kệ Vua.',
  },
  {
    number: 10,
    category: 'special',
    title: 'Điều kiện nhập thành (Castling)',
    summary:
      'Chỉ nhập thành khi Vua và Xe chưa từng đi, các ô ở giữa hoàn toàn trống, Vua không đang bị chiếu và không đi qua ô bị tấn công.',
    watchOut: 'Dấu hiệu gian lận: Nhập thành xuyên qua quân cản hoặc nhập thành khi đang bị chiếu.',
  },
  {
    number: 11,
    category: 'special',
    title: 'Bắt Tốt qua đường (En Passant)',
    summary:
      'Khi Tốt địch từ hàng xuất phát tiến 2 ô đứng ngay cạnh Tốt mình, bạn có quyền ăn chéo vào ô Tốt địch vừa lướt qua — nhưng chỉ ngay ở lượt kế tiếp.',
    watchOut: 'Dấu hiệu gian lận: Thực hiện bắt qua đường trễ lượt hoặc với quân không phải Tốt.',
  },
  {
    number: 12,
    category: 'special',
    title: 'Phong cấp quân Tốt (Promotion)',
    summary:
      'Tốt chạm hàng cuối bắt buộc phải đổi thành Hậu, Xe, Tượng hoặc Mã; không được giữ nguyên làm Tốt và không được phong thành Vua.',
    watchOut: 'Dấu hiệu gian lận: Tốt chạm đáy bàn cờ mà biến thành Vua hoặc đứng nguyên.',
  },
  {
    number: 13,
    category: 'violations',
    title: 'Quân bị ghim tuyệt đối (Pin)',
    summary:
      'Quân đang đứng chắn giữa Vua nhà và quân tấn công địch (Xe, Tượng, Hậu) không được phép rời khỏi đường thẳng/chéo để hở Vua.',
    watchOut: 'Dấu hiệu gian lận: Quân bị ghim tự ý chạy đi làm Vua của chính mình bị chiếu.',
  },
  {
    number: 14,
    category: 'violations',
    title: 'Cấm triệu hồi quân từ ngoài bàn cờ',
    summary:
      'Mọi quân trên bàn cờ đều xuất phát từ đầu ván (hoặc phong cấp hợp lệ). Không bên nào được đặt thêm quân mới lên ô trống.',
    watchOut: 'Dấu hiệu gian lận: Bỗng nhiên xuất hiện thêm Mã, Xe hay Hậu mới trên ô trống.',
  },
  {
    number: 15,
    category: 'violations',
    title: 'Mỗi bên chỉ có duy nhất 1 Vua',
    summary:
      'Mỗi người chơi chỉ có đúng 1 quân Vua trên bàn cờ và Vua không bao giờ bị ăn trực tiếp như quân thường.',
    watchOut: 'Dấu hiệu gian lận: Xuất hiện Vua thứ hai trên bàn cờ.',
  },
  {
    number: 16,
    category: 'violations',
    title: 'Ăn quân phải đặt quân tới ô nạn nhân',
    summary:
      'Để ăn một quân đối phương, quân tấn công phải di chuyển hợp lệ tới đúng ô đó. Không được đứng yên một chỗ rồi xóa quân địch từ xa.',
    watchOut: 'Dấu hiệu gian lận: Một quân Trắng của bạn tự dưng biến mất mà quân Đen không hề nhảy vào ô đó.',
  },
  {
    number: 17,
    category: 'violations',
    title: 'Hai Vua không được đứng sát nhau',
    summary:
      'Khoảng cách tối thiểu giữa Vua Trắng và Vua Đen luôn phải từ 2 ô trở lên; hai Vua không bao giờ đứng ở hai ô kề nhau.',
    watchOut: 'Dấu hiệu gian lận: Vua địch bước sát cạnh Vua của bạn.',
  },
  {
    number: 18,
    category: 'special',
    title: 'Các điều kiện hòa cờ chuẩn',
    summary:
      'Ván cờ hòa khi hết nước đi hợp lệ (Stalemate), lặp lại thế cờ 3 lần, đủ 50 nước không ăn quân/đi Tốt, hoặc không đủ lực lượng chiếu hết.',
    watchOut: 'Cách chơi: Khi thua thế hãy tận dụng chiếu vĩnh viễn hoặc thế Stalemate để thủ hòa!',
  },
];

export function parseRuleNumberInput(raw: string): number | null {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return null;
  const num = Number(digits);
  if (!Number.isInteger(num) || num < 1 || num > CHESS_RULEBOOK.length) return null;
  return num;
}
