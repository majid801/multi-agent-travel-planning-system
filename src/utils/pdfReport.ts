import { jsPDF } from 'jspdf';
import type { TravelPlanData } from '../types/travel.ts';

export function downloadTravelReportPdf(
  title: string,
  plan: TravelPlanData
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxLineWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (needed = 28) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 52;
    }
  };

  const addHeading = (text: string) => {
    ensureSpace(36);
    y += 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 76, 129);
    doc.text(text, margin, y);
    y += 6;
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;
  };

  const addParagraph = (text: string, fontSize = 10, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(text, maxLineWidth) as string[];
    for (const line of lines) {
      ensureSpace(16);
      doc.text(line, margin, y);
      y += fontSize + 4;
    }
    y += 4;
  };

  // Title Banner
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(title, maxLineWidth) as string[];
  for (const line of titleLines) {
    doc.text(line, margin, y);
    y += 24;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `${plan.parsedRequest.origin} -> ${plan.parsedRequest.destinations.join(' / ')}  |  ${plan.parsedRequest.startDate} to ${plan.parsedRequest.endDate} (${plan.parsedRequest.durationDays} days)  |  Mode: ${plan.parsedRequest.travelMode}`,
    margin,
    y
  );
  y += 18;

  // Executive Summary
  addHeading('1. Executive Travel Brief');
  addParagraph(plan.reportSummary || plan.destinationResearch.overview);

  // Destination Overview
  addHeading('2. Destination Research & Attractions');
  addParagraph(plan.destinationResearch.overview);
  if (plan.destinationResearch.culturalNotes) {
    addParagraph(`Cultural Notes: ${plan.destinationResearch.culturalNotes}`);
  }
  for (const attr of plan.destinationResearch.popularAttractions.slice(0, 6)) {
    addParagraph(
      `- ${attr.name} (${attr.category}, ~${attr.estimatedHours}h, est. $${attr.estimatedTicketCost} USD) — ${attr.notes}`,
      9.5
    );
  }

  // Flights & Lodging
  addHeading('3. Flight & Accommodation Intelligence');
  addParagraph(
    `Flights (${plan.flightResearch.originAirport} -> ${plan.flightResearch.destinationAirport}): ${plan.flightResearch.providerNote}`,
    9.5
  );
  if (plan.flightResearch.recommendedCarriers.length > 0) {
    addParagraph(
      `Typical Carriers: ${plan.flightResearch.recommendedCarriers.join(', ')} | Duration: ${plan.flightResearch.typicalFlightDuration}`,
      9.5
    );
  }
  addParagraph(`Accommodation Note: ${plan.hotelResearch.providerNote}`, 9.5);
  for (const h of plan.hotelResearch.options.slice(0, 4)) {
    addParagraph(
      `- ${h.name} (${h.neighborhood}) — ${h.estimatedNightlyRange} — ${h.proximityNote}`,
      9.5
    );
  }

  // Day-by-Day Itinerary
  addHeading('4. Day-by-Day Travel Itinerary');
  for (const day of plan.itineraryDays) {
    ensureSpace(40);
    addParagraph(
      `Day ${day.dayNumber} (${day.date}) — ${day.city}: ${day.theme}`,
      10.5,
      true
    );
    for (const act of day.activities) {
      addParagraph(
        `  [${act.timeSlot}] ${act.title} @ ${act.location} (${act.durationHours}h, est. ${act.estimatedCost} ${plan.budgetBreakdown.currency}) — ${act.description}`,
        9.2
      );
    }
  }

  // Budget Ledger
  addHeading('5. Estimated Budget Breakdown');
  addParagraph(plan.budgetBreakdown.disclaimer, 9);
  for (const cat of plan.budgetBreakdown.categories) {
    addParagraph(
      `- ${cat.category}: ${cat.estimatedAmount.toLocaleString()} ${plan.budgetBreakdown.currency} (${cat.basis.replace(/_/g, ' ')}) — ${cat.notes}`,
      9.5
    );
  }
  addParagraph(
    `Total Estimated Cost: ${plan.budgetBreakdown.totalEstimatedCost.toLocaleString()} ${plan.budgetBreakdown.currency} vs Target Budget: ${plan.budgetBreakdown.targetBudget.toLocaleString()} ${plan.budgetBreakdown.currency} (Daily Avg: ${plan.budgetBreakdown.dailyAverage.toLocaleString()} ${plan.budgetBreakdown.currency})`,
    10,
    true
  );

  // Weather & Packing
  addHeading('6. Weather Forecast & Packing Checklist');
  addParagraph(plan.weatherResearch.summary, 9.5);
  if (plan.weatherResearch.packingChecklist.length > 0) {
    addParagraph(
      `Packing List: ${plan.weatherResearch.packingChecklist.join(' • ')}`,
      9.5
    );
  }

  // Document Checklist
  addHeading('7. Travel Document Checklist');
  for (const docItem of plan.documentChecklist) {
    addParagraph(
      `- [${docItem.required ? 'Required' : 'Recommended'}] ${docItem.item}: ${docItem.notes}`,
      9.5
    );
  }

  // Sources
  if (plan.allSources.length > 0) {
    addHeading('8. External References & Grounded Sources');
    for (const src of plan.allSources.slice(0, 12)) {
      addParagraph(`- ${src.title} (${src.agent}): ${src.url}`, 8.5);
    }
  }

  const safeSlug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  doc.save(`travelmate-report-${safeSlug || 'trip'}.pdf`);
}
