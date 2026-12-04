import { Snowflake, CircleGauge, AirVent, Armchair, Fan, KeyRound, Power, Settings, Car, Monitor, Gauge, BatteryCharging, Smartphone, Navigation, Bluetooth, Volume2, Radio, ShieldCheck, Zap, Camera } from "lucide-react";
import { slug as normalizeOptionToken } from "./wizardAssets";

const featureIconMap = {
  "air-conditioning": Snowflake,
  "climate-control": CircleGauge,
  "rear-ac": AirVent,
  "leather-seats": Armchair,
  "fabric-seats": Armchair,
  "power-seats": Armchair,
  "heated-seats": Armchair,
  "ventilated-seats": Fan,
  "memory-seats": Armchair,
  "keyless-entry": KeyRound,
  "push-button": Power,
  "remote-engine": Settings,
  "power-windows": Car,
  "power-door": KeyRound,
  "power-tailgate": Power,
  sunroof: Monitor,
  "panoramic-sunroof": Monitor,
  "cruise-control": Gauge,
  "adaptive-cruise-control": Gauge,
  "steering-controls": CircleGauge,
  "wireless-charger": BatteryCharging,
  "apple-carplay": Smartphone,
  "android-auto": Navigation,
  bluetooth: Bluetooth,
  "touchscreen-display": Monitor,
  "digital-cluster": CircleGauge,
  "sound-system": Volume2,
  "rear-entertainment": Radio,
  "head-up-display": Navigation,
  abs: ShieldCheck,
  "traction-control": ShieldCheck,
  "quick-shifter": Settings,
  "bluetooth-connectivity": Bluetooth,
  "gps-navigation": Navigation,
  "led-headlights": Zap,
  "usb-charging-port": BatteryCharging,
  "digital-instrument-cluster": CircleGauge,
  "heated-grips": Zap,
  "keyless-start": KeyRound,
  "riding-modes": Gauge,
  windshield: ShieldCheck,
  "crash-guards": ShieldCheck,
  "air-suspension": AirVent,
  "reverse-camera": Camera,
  "backup-camera": Camera,
  "parking-sensors": CircleGauge,
  "hydraulic-lift": Settings,
  "power-steering": CircleGauge,
  "tail-lift": Settings,
  "load-monitoring": Gauge,
  "refrigeration-unit": Snowflake,
  "gps-tracking": Navigation,
  "quick-coupler": Settings,
  "hydraulic-quick-hitch": Settings,
  "boom-float": Settings,
  "auxiliary-hydraulics": Settings,
  "rops-cabin": ShieldCheck,
  "auto-idle": Gauge,
  telematics: Monitor,
  "load-sensing": Gauge,
  "rear-camera": Camera,
};

const featureKeywordIconRules = [
  [/air|climate|cool|refrigerat|ac\b/i, Snowflake],
  [/seat|chair|grip/i, Armchair],
  [/battery|charg|electric|usb/i, BatteryCharging],
  [/bluetooth|connect|app|smartphone|carplay|android/i, Smartphone],
  [/camera|reverse|backup/i, Camera],
  [/gps|navigation|tracking|map/i, Navigation],
  [/cruise|gauge|speed|idle|mode|monitor|telematic/i, Gauge],
  [/key|lock|remote|start/i, KeyRound],
  [/power|hydraulic|lift|tail|steering/i, Power],
  [
    /safety|abs|traction|shield|guard|crash|lane|warning|pressure|rops|fops/i,
    ShieldCheck,
  ],
  [/light|led|lamp|beacon|headlight|fog/i, Zap],
  [/audio|sound|speaker|radio|entertainment/i, Volume2],
  [/sunroof|display|screen|cluster|touch/i, Monitor],
];

export const resolveFeatureIcon = (value, label) => {
  const normalized = normalizeOptionToken(value || label);

  if (featureIconMap[normalized]) {
    return featureIconMap[normalized];
  }

  const text = `${label || ""} ${value || ""}`;
  return (
    featureKeywordIconRules.find(([pattern]) => pattern.test(text))?.[1] ||
    Settings
  );
};

