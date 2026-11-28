import type { Budget, RecurringExpense, Transaction } from "../../../types";
import { Decimal } from "../decimal";

export type BudgetVsActual = {
  category: string;
  budgetAmount: Decimal;
  actualSpent: Decimal;
  variance: Decimal;
  variancePercentage: number;
};

export type FinanceSummary = {
  totalIncome: Decimal;
  totalExpenses: Decimal;
  netPosition: Decimal;
  expenseRatio: Decimal;
  budgetVariance: BudgetVsActual[];
  monthlyTrend: Array<{
    month: string;
    income: Decimal;
    expenses: Decimal;
    net: Decimal;
  }>;
};

const CATEGORY_MAP: Record<string, string[]> = {
  Salaries: ["Salary"],
  Utilities: ["Utility", "Maintenance"],
  Benevolence: ["Benevolence"],
  General: ["Expense"],
};

function findMapping(budgetCategory: string, type: string): boolean {
  const mapped = CATEGORY_MAP[budgetCategory];
  if (!mapped) return budgetCategory.toLowerCase() === type.toLowerCase();
  return mapped.some(m => m.toLowerCase() === type.toLowerCase());
}

export function computeBudgetVsActuals(budgets: Budget[], transactions: Transaction[]): BudgetVsActual[] {
  const expenses = transactions.filter(t => t.category === "Expense");

  return budgets.map(budget => {
    const matching = expenses.filter(t => findMapping(budget.category, t.type));
    const actualSpent = matching.reduce((sum, t) => sum.add(Decimal.fromNumber(t.amount)), Decimal.fromNumber(0));
    const variance = Decimal.fromNumber(budget.amount).subtract(actualSpent);
    const variancePercentage = budget.amount > 0 ? 
      variance.divide(Decimal.fromNumber(budget.amount)).toNumber() * 100 : 0;

    return {
      category: budget.category,
      budgetAmount: Decimal.fromNumber(budget.amount),
      actualSpent,
      variance,
      variancePercentage,
    };
  });
}

export function getUpcomingRecurringExpenses(expenses: RecurringExpense[]): RecurringExpense[] {
  return [...expenses].sort((a, b) => a.nextDate.localeCompare(b.nextDate));
}

export function generateFinanceSummary(transactions: Transaction[], budgets: Budget[]): FinanceSummary {
  const incomeTransactions = transactions.filter(t => t.category === "Income");
  const expenseTransactions = transactions.filter(t => t.category === "Expense");

  const totalIncome = incomeTransactions.reduce((sum, t) => sum.add(Decimal.fromNumber(t.amount)), Decimal.fromNumber(0));
  const totalExpenses = expenseTransactions.reduce((sum, t) => sum.add(Decimal.fromNumber(t.amount)), Decimal.fromNumber(0));

  const budgetVariance = computeBudgetVsActuals(budgets, transactions);
  const totalBudgeted = budgetVariance.reduce((sum, item) => sum.add(item.budgetAmount), Decimal.fromNumber(0));
  const expenseRatio = totalBudgeted.toNumber() > 0 ? 
    totalExpenses.divide(totalBudgeted) : Decimal.fromNumber(0);

  // Calculate monthly trend
  const monthlyTrend = calculateMonthlyTrend(transactions);

  return {
    totalIncome,
    totalExpenses,
    netPosition: totalIncome.subtract(totalExpenses),
    expenseRatio,
    budgetVariance,
    monthlyTrend,
  };
}

function calculateMonthlyTrend(transactions: Transaction[]): Array<{
  month: string;
  income: Decimal;
  expenses: Decimal;
  net: Decimal;
}> {
  const monthlyData: Record<string, { income: Decimal; expenses: Decimal }> = {};

  transactions.forEach(transaction => {
    const date = new Date(transaction.date);
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    
    if (!monthlyData[monthKey]) {
      monthlyData[monthKey] = {
        income: Decimal.fromNumber(0),
        expenses: Decimal.fromNumber(0),
      };
    }

    if (transaction.category === "Income") {
      monthlyData[monthKey].income = monthlyData[monthKey].income.add(Decimal.fromNumber(transaction.amount));
    } else if (transaction.category === "Expense") {
      monthlyData[monthKey].expenses = monthlyData[monthKey].expenses.add(Decimal.fromNumber(transaction.amount));
    }
  });

  return Object.entries(monthlyData)
    .map(([month, data]) => ({
      month,
      income: data.income,
      expenses: data.expenses,
      net: data.income.subtract(data.expenses),
    }))
    .sort((a, b) => a.month.localeCompare(b.month));
}

export function formatCurrency(amount: Decimal, currency = 'KES'): string {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount.toNumber());
}

export function getFinancialHealthScore(summary: FinanceSummary): number {
  // Calculate a financial health score (0-100)
  let score = 50; // Base score

  // Add points for positive net position
  if (summary.netPosition.greaterThan(Decimal.fromNumber(0))) {
    score += 20;
  }

  // Add points for good expense ratio (below 80%)
  if (summary.expenseRatio.lessThan(Decimal.fromNumber(0.8))) {
    score += 15;
  }

  // Add points for budget adherence (less than 10% variance)
  const avgVariance = summary.budgetVariance.reduce((sum, item) => 
    sum.add(Decimal.fromNumber(Math.abs(item.variancePercentage))), Decimal.fromNumber(0)
  ).divide(Decimal.fromNumber(summary.budgetVariance.length));

  if (avgVariance.lessThan(Decimal.fromNumber(10))) {
    score += 15;
  }

  return Math.min(100, Math.max(0, score));
}

export function getFinancialAdvice(summary: FinanceSummary): string[] {
  const advice: string[] = [];

  if (summary.netPosition.lessThan(Decimal.fromNumber(0))) {
    advice.push("Consider reducing expenses to improve your financial position.");
  }

  if (summary.expenseRatio.greaterThan(Decimal.fromNumber(0.8))) {
    advice.push("Your expenses are high relative to income. Consider budget adjustments.");
  }

  const negativeVariances = summary.budgetVariance.filter(item => 
    item.variance.lessThan(Decimal.fromNumber(0))
  );

  if (negativeVariances.length > 0) {
    advice.push("Some categories are over budget. Review spending in these areas.");
  }

  const positiveVariances = summary.budgetVariance.filter(item => 
    item.variance.greaterThan(Decimal.fromNumber(0))
  );

  if (positiveVariances.length > summary.budgetVariance.length / 2) {
    advice.push("You're consistently under budget. Consider increasing allocations to important areas.");
  }

  return advice;
}