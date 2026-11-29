export type CampusZone = 'front' | 'center' | 'left' | 'right';

export interface CampusLocation {
  id: string;
  name: string;
  shortName: string;
  zone: CampusZone;
  zoneLabel: string;
  description: string;
  details: string[];
  accentColor: string;
  /** World center of the building / landmark */
  position: [number, number, number];
  /** World position of the floating Thai label */
  labelPosition: [number, number, number];
  /** Camera position when zooming to this landmark */
  cameraPosition: [number, number, number];
  /** Camera OrbitControls lookAt target when zoomed in */
  cameraTarget: [number, number, number];
}

export const OVERVIEW_CAMERA = {
  position: [0, 56, 86] as [number, number, number],
  target: [0, 2, -2] as [number, number, number],
};

export const ZONE_META: Record<
  CampusZone,
  { title: string; subtitle: string; color: string }
> = {
  front: {
    title: 'ด้านหน้า (ทิศตะวันตก)',
    subtitle: 'ทางเข้าหลักและถนนใหญ่',
    color: '#ec4899',
  },
  center: {
    title: 'โซนกลาง',
    subtitle: 'ลานกิจกรรมและอาคารหลัก',
    color: '#2563eb',
  },
  left: {
    title: 'โซนซ้าย (ทิศเหนือ)',
    subtitle: 'กลุ่มอาคารเรียน 1 – 3',
    color: '#ea580c',
  },
  right: {
    title: 'โซนขวา (ทิศใต้)',
    subtitle: 'ห้องสมุด อาคาร 4 – 5 และโรงยิม',
    color: '#0d9488',
  },
};

export const CAMPUS_LOCATIONS: CampusLocation[] = [
  // Front (West)
  {
    id: 'gate',
    name: 'ประตูทางเข้าและป้ายโรงเรียน',
    shortName: 'ป้ายโรงเรียน / ทางเข้า',
    zone: 'front',
    zoneLabel: 'ด้านหน้า (ทิศตะวันตก)',
    description:
      'ทางเข้าหลักโรงเรียนหนองบัววิทยายน ติดถนนใหญ่ด้านทิศตะวันตก พร้อมป้ายชื่อโรงเรียนสีน้ำเงิน-ทองและรั้วสีชมพู-ขาวอันเป็นเอกลักษณ์',
    details: ['ติดถนนใหญ่ 4 เลน', 'ทางม้าลายข้ามถนน', 'ไฟส่องป้ายอัตโนมัติยามค่ำคืน'],
    accentColor: '#ec4899',
    position: [-6, 0, 40.3],
    labelPosition: [-4, 8.2, 40.5],
    cameraPosition: [-8, 17, 68],
    cameraTarget: [-4, 3, 39],
  },
  {
    id: 'guardhouse',
    name: 'ป้อมยามรักษาความปลอดภัย',
    shortName: 'ป้อมยาม',
    zone: 'front',
    zoneLabel: 'ด้านหน้า (ทิศตะวันตก)',
    description:
      'จุดคัดกรองและดูแลความปลอดภัยบริเวณประตูทางเข้าหลัก พร้อมไม้กั้นจราจรสำหรับรถรับ-ส่งนักเรียนและผู้มาติดต่อ',
    details: ['จุดลงทะเบียนผู้มาติดต่อ', 'ดูแลจราจรหน้าโรงเรียน', 'เปิดไฟสว่างตลอดคืน'],
    accentColor: '#f97316',
    position: [-21.5, 0, 36.8],
    labelPosition: [-21.5, 6.2, 36.8],
    cameraPosition: [-28, 12, 52],
    cameraTarget: [-21.5, 2, 36.8],
  },
  {
    id: 'shrine',
    name: 'หอพระพุทธรูปประจำโรงเรียน',
    shortName: 'พระพุทธรูป',
    zone: 'front',
    zoneLabel: 'ด้านหน้า (ทิศตะวันตก)',
    description:
      'ศาลาประดิษฐานพระพุทธรูปประจำโรงเรียนหนองบัววิทยายน ตั้งอยู่ท่ามกลางสวนหย่อมร่มรื่นด้านหน้า เพื่อให้นักเรียนและบุคลากรสักการะบูชา',
    details: ['ศาลาทรงไทยหลังคาซ้อนชั้น', 'สวนดอกไม้โดยรอบ', 'โคมไฟส่องสว่างยามค่ำคืน'],
    accentColor: '#eab308',
    position: [-7.5, 0, 36.0],
    labelPosition: [-7.5, 7.0, 36.0],
    cameraPosition: [-12, 11, 50],
    cameraTarget: [-7.5, 2.5, 36.0],
  },

  // Center Zone
  {
    id: 'dome',
    name: 'โดมอเนกประสงค์',
    shortName: 'โดม',
    zone: 'center',
    zoneLabel: 'โซนกลาง',
    description:
      'ลานกีฬาในร่มขนาดใหญ่หลังคาโค้งสีขาวคาดแถบช่องแสงสีน้ำเงิน ใช้สำหรับกิจกรรมหน้าเสาธง กีฬาบาสเกตบอล วอลเลย์บอล และงานพิธีสำคัญ',
    details: ['สนามบาสเกตบอลมาตรฐาน', 'หลังคาโค้งกันแดดกันฝน', 'สปอร์ตไลท์ส่องสนามยามค่ำคืน'],
    accentColor: '#2563eb',
    position: [-2.5, 0, 16.5],
    labelPosition: [-2.5, 13.8, 16.5],
    cameraPosition: [16, 22, 42],
    cameraTarget: [-2.5, 4, 16.5],
  },
  {
    id: 'flagpole',
    name: 'ลานเสาธงชาติ',
    shortName: 'เสาธงชาติ',
    zone: 'center',
    zoneLabel: 'โซนกลาง',
    description:
      'ลานกิจกรรมศูนย์กลางของโรงเรียน ล้อมรอบด้วยแปลงไม้ดอกสีสันสดใส เป็นจุดเชื่อมต่อระหว่างโดมอเนกประสงค์และอาคารอเนกประสงค์',
    details: ['แท่นเสาธงทรงกลมประดับไม้ดอก', 'ธงชาติไทยโบกสะบัด', 'จุดนัดพบกลางโรงเรียน'],
    accentColor: '#dc2626',
    position: [-2.5, 0, 0.5],
    labelPosition: [-2.5, 16.0, 0.5],
    cameraPosition: [14, 18, 18],
    cameraTarget: [-2.5, 5.5, 0.5],
  },
  {
    id: 'multipurpose',
    name: 'อาคารอเนกประสงค์',
    shortName: 'อาคารอเนกประสงค์',
    zone: 'center',
    zoneLabel: 'โซนกลาง',
    description:
      'หอประชุมและอาคารอเนกประสงค์ขนาดใหญ่สำหรับจัดประชุม สัมมนา กิจกรรมวิชาการ และพิธีมอบประกาศนียบัตรของโรงเรียน',
    details: ['ห้องประชุมขนาดใหญ่', 'โถงกระจกด้านหน้า', 'เชื่อมต่อลานเสาธงชาติ'],
    accentColor: '#0284c7',
    position: [-2.5, 0, -14.5],
    labelPosition: [-2.5, 11.4, -14.5],
    cameraPosition: [16, 20, 10],
    cameraTarget: [-2.5, 3.5, -14.5],
  },
  {
    id: 'building-6',
    name: 'อาคาร 6 (สีชมพู หลังคาสีฟ้า)',
    shortName: 'อาคาร 6',
    zone: 'center',
    zoneLabel: 'โซนกลาง (ด้านหลัง)',
    description:
      'อาคารเรียน 3 ชั้นขนาดใหญ่ที่เป็นจุดเด่นสีสันสดใส ตัวอาคารสีชมพูพาสเทลตัดกับหลังคาทรงปั้นหยาขนาดใหญ่สีฟ้าสดใส วางตัวทอดยาวบริเวณด้านหลังโรงเรียน',
    details: ['อาคารเรียน 3 ชั้น สีชมพู-ฟ้า', 'ระเบียงทางเดินกว้างโปร่ง', 'ห้องเรียนและห้องปฏิบัติการ'],
    accentColor: '#ec4899',
    position: [-2.5, 0, -34.5],
    labelPosition: [-2.5, 14.5, -34.5],
    cameraPosition: [16, 24, -4],
    cameraTarget: [-2.5, 5, -34.5],
  },

  // Left Zone (North)
  {
    id: 'building-1',
    name: 'อาคาร 1',
    shortName: 'อาคาร 1',
    zone: 'left',
    zoneLabel: 'โซนซ้าย (ทิศเหนือ)',
    description:
      'อาคารเรียน 2 ชั้นหลังแรกทางฝั่งทิศเหนือ ใกล้ประตูทางเข้าและป้อมยาม รายล้อมด้วยต้นไม้ใหญ่ร่มรื่น',
    details: ['อาคารเรียน 2 ชั้น', 'หลังคาสีส้มอิฐทรงปั้นหยา', 'ห้องอำนวยการและห้องเรียน'],
    accentColor: '#ea580c',
    position: [-33, 0, 21],
    labelPosition: [-33, 11.2, 21],
    cameraPosition: [-10, 19, 34],
    cameraTarget: [-33, 3.5, 21],
  },
  {
    id: 'building-2',
    name: 'อาคาร 2',
    shortName: 'อาคาร 2',
    zone: 'left',
    zoneLabel: 'โซนซ้าย (ทิศเหนือ)',
    description:
      'อาคารเรียน 2 ชั้นตอนกลางฝั่งทิศเหนือ อยู่ติดถนนภายในโรงเรียนและมีอาคารห้องน้ำคั่นกลางระหว่างอาคาร 1 และอาคาร 3',
    details: ['อาคารเรียน 2 ชั้น', 'ระเบียงทางเดินยาวด้านหน้า', 'ใกล้ห้องน้ำนักเรียน'],
    accentColor: '#ea580c',
    position: [-33, 0, -1],
    labelPosition: [-33, 11.2, -1],
    cameraPosition: [-10, 19, 13],
    cameraTarget: [-33, 3.5, -1],
  },
  {
    id: 'building-3',
    name: 'อาคาร 3',
    shortName: 'อาคาร 3',
    zone: 'left',
    zoneLabel: 'โซนซ้าย (ทิศเหนือ)',
    description:
      'อาคารเรียน 2 ชั้นโซนท้ายฝั่งทิศเหนือ เชื่อมต่อสะดวกสู่ถนนด้านหลังและอาคาร 6 บรรยากาศเงียบสงบเหมาะแก่การเรียนรู้',
    details: ['อาคารเรียน 2 ชั้น', 'ใกล้โซนอาคาร 6', 'มีห้องน้ำด้านหลังอาคาร'],
    accentColor: '#ea580c',
    position: [-33, 0, -23],
    labelPosition: [-33, 11.2, -23],
    cameraPosition: [-10, 19, -8],
    cameraTarget: [-33, 3.5, -23],
  },

  // Right Zone (South)
  {
    id: 'library',
    name: 'อาคารห้องสมุด',
    shortName: 'ห้องสมุด',
    zone: 'right',
    zoneLabel: 'โซนขวา (ทิศใต้)',
    description:
      'ศูนย์การเรียนรู้และห้องสมุดโรงเรียน โทนสีเขียวมิ้นต์-ครีมอบอุ่น หน้าต่างกระจกบานใหญ่รับแสงธรรมชาติ พร้อมมุมอ่านหนังสือริมสวนด้านหน้า',
    details: ['คลังหนังสือและสื่อการเรียนรู้', 'หน้าต่างกระจกโปร่งแสง', 'ใกล้เรือนพยาบาล'],
    accentColor: '#0d9488',
    position: [31, 0, 24.5],
    labelPosition: [31, 10.6, 24.5],
    cameraPosition: [10, 17, 42],
    cameraTarget: [31, 3.2, 24.5],
  },
  {
    id: 'infirmary',
    name: 'เรือนพยาบาล',
    shortName: 'เรือนพยาบาล',
    zone: 'right',
    zoneLabel: 'โซนขวา (ทิศใต้)',
    description:
      'ห้องพยาบาลดูแลสุขภาพและปฐมพยาบาลเบื้องต้นสำหรับนักเรียน ตั้งอยู่ด้านหน้าอาคารห้องสมุด มองเห็นสัญลักษณ์กากบาทสีแดงชัดเจน',
    details: ['บริการปฐมพยาบาลเบื้องต้น', 'เตียงพักผ่อนนักเรียน', 'ใกล้ประตูทางเข้าฝั่งใต้'],
    accentColor: '#ef4444',
    position: [31, 0, 35.2],
    labelPosition: [31, 6.8, 35.2],
    cameraPosition: [18, 12, 50],
    cameraTarget: [31, 2.2, 35.2],
  },
  {
    id: 'building-4',
    name: 'อาคาร 4',
    shortName: 'อาคาร 4',
    zone: 'right',
    zoneLabel: 'โซนขวา (ทิศใต้)',
    description:
      'อาคารเรียน 2 ชั้นฝั่งทิศใต้ ตั้งอยู่ถัดจากอาคารห้องสมุด หน้าอาคารประดับด้วยพุ่มไม้และดอกไม้สีสดใส',
    details: ['อาคารเรียน 2 ชั้น', 'เชื่อมต่อถนนฝั่งทิศใต้', 'ห้องเรียนสายวิทย์-คณิต'],
    accentColor: '#d97706',
    position: [31.5, 0, 8],
    labelPosition: [31.5, 11.2, 8],
    cameraPosition: [9, 19, 22],
    cameraTarget: [31.5, 3.5, 8],
  },
  {
    id: 'building-5',
    name: 'อาคาร 5',
    shortName: 'อาคาร 5',
    zone: 'right',
    zoneLabel: 'โซนขวา (ทิศใต้)',
    description:
      'อาคารเรียน 2 ชั้นฝั่งทิศใต้ ถัดจากอาคาร 4 เชื่อมต่อใกล้กับโรงยิมและลานกิจกรรมกลางโรงเรียน',
    details: ['อาคารเรียน 2 ชั้น', 'ใกล้โรงยิมและห้องน้ำ', 'บรรยากาศโปร่งโล่ง'],
    accentColor: '#d97706',
    position: [31.5, 0, -10],
    labelPosition: [31.5, 11.2, -10],
    cameraPosition: [9, 19, 4],
    cameraTarget: [31.5, 3.5, -10],
  },
  {
    id: 'gym',
    name: 'โรงยิม',
    shortName: 'โรงยิม',
    zone: 'right',
    zoneLabel: 'โซนขวา (ทิศใต้)',
    description:
      'อาคารพลศึกษาและโรงยิมในร่มขนาดใหญ่บริเวณมุมด้านหลังฝั่งทิศใต้ โดดเด่นด้วยหลังคาโค้งสีฟ้า-เงินและโถงกระจกสว่างไสว',
    details: ['สนามกีฬาในร่มอเนกประสงค์', 'หลังคาโค้งทรงโมเดิร์น', 'ไฟสนามสว่างชัดเจนตอนกลางคืน'],
    accentColor: '#2563eb',
    position: [31.5, 0, -31.5],
    labelPosition: [31.5, 11.8, -31.5],
    cameraPosition: [9, 20, -11],
    cameraTarget: [31.5, 3.8, -31.5],
  },
];
