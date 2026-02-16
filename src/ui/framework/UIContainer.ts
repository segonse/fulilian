// UI 容器 — UIComponent 的具体实现，用作通用布局容器
import { UIComponent, UIComponentOptions } from './UIComponent';

export class UIContainer extends UIComponent {
  constructor(options: UIComponentOptions = {}) {
    super(options);
  }
}
