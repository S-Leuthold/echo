#!/bin/bash

# End-to-End Project Creation Test in Safari
# Tests the complete conversational flow from category selection to project creation

echo "🧪 Running END-TO-END Project Creation Test in Safari..."
echo "📋 Testing complete flow:"
echo "   1. Category Selection (Presentations)"
echo "   2. Conversational Discovery"
echo "   3. Information Gathering" 
echo "   4. Project Confirmation"
echo "   5. Milestone Generation"
echo "   6. Project Creation"
echo ""

# Run the end-to-end test in Safari with visible browser
npx playwright test tests/safari/category-system.spec.ts -g "complete end-to-end project creation" --project=webkit --headed

echo ""
echo "🎉 End-to-End Testing Complete!"
echo "💡 This test validates:"
echo "   ✅ SOM fractions presentation scenario"
echo "   ✅ Discovery → Confirmation → Expert Coaching stages"
echo "   ✅ Milestone generation and display"
echo "   ✅ Project creation completion"
echo "   ✅ Navigation back to projects list"