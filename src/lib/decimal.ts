export class Decimal {
  private value: string;

  constructor(value: string | number) {
    this.value = typeof value === 'number' ? value.toFixed(2) : String(value);
  }

  static fromNumber(num: number): Decimal {
    return new Decimal(num.toFixed(2));
  }

  static fromString(str: string): Decimal {
    return new Decimal(str);
  }

  add(other: Decimal): Decimal {
    const result = parseFloat(this.value) + parseFloat(other.value);
    return new Decimal(result.toFixed(2));
  }

  subtract(other: Decimal): Decimal {
    const result = parseFloat(this.value) - parseFloat(other.value);
    return new Decimal(result.toFixed(2));
  }

  multiply(other: Decimal): Decimal {
    const result = parseFloat(this.value) * parseFloat(other.value);
    return new Decimal(result.toFixed(2));
  }

  divide(other: Decimal): Decimal {
    const result = parseFloat(this.value) / parseFloat(other.value);
    return new Decimal(result.toFixed(2));
  }

  toString(): string {
    return this.value;
  }

  toNumber(): number {
    return parseFloat(this.value);
  }

  equals(other: Decimal): boolean {
    return this.value === other.value;
  }

  greaterThan(other: Decimal): boolean {
    return parseFloat(this.value) > parseFloat(other.value);
  }

  lessThan(other: Decimal): boolean {
    return parseFloat(this.value) < parseFloat(other.value);
  }

  greaterThanOrEqual(other: Decimal): boolean {
    return parseFloat(this.value) >= parseFloat(other.value);
  }

  lessThanOrEqual(other: Decimal): boolean {
    return parseFloat(this.value) <= parseFloat(other.value);
  }

  toLocaleString(locale = 'en-US', options?: Intl.NumberFormatOptions): string {
    return parseFloat(this.value).toLocaleString(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      ...options,
    });
  }
}