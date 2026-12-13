import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, ScanLine } from 'lucide-react';
import { getScan } from '../api/client';
import Loader from '../components/Loader';
import ProductHeader from '../components/Results/ProductHeader';
import Verdict from '../components/Results/Verdict';
import RiskChecklist from '../components/Results/RiskChecklist';
import IngredientBreakdown from '../components/Results/IngredientBreakdown';
import AdditivesRadar from '../components/Results/AdditivesRadar';
import NutritionSnapshot from '../components/Results/NutritionSnapshot';
import AllergyPanel from '../components/Results/AllergyPanel';
import EnvironmentalPanel from '../components/Results/EnvironmentalPanel';
import ChatbotWidget from '../components/Results/ChatbotWidget';
import CompliancePanel from '../components/Results/CompliancePanel';

const Results = () => {
    const { scanId: id } = useParams();
    const [state, setState] = useState({ loading: true });

    useEffect(() => {
        let current = true;
        setState({ loading: true });
        getScan(id).then(res => current && setState(res.success ? { result: res.data } : { error: res.message }));
        return () => { current = false; };
    }, [id]);

    if (state.loading) return <Loader text="Loading result..." />;

    if (state.error) {
        return (
            <div className="results-container text-center">
                <h2>{state.error}</h2>
                <Link to="/scan" className="btn-primary">Scan a product</Link>
            </div>
        );
    }

    const { healthScore, ecoScore, structureData, benefits, notes = [], scanId,
        userPreferences, detectedAllergens, productImage } = state.result;

    return (
        <div className="results-container" style={{ paddingBottom: '90px' }}>
            <Link to="/history" className="back-btn" style={{ gap: '8px' }}>
                <ArrowLeft size={20} /> All scans
            </Link>

            <ProductHeader product={{ image: productImage }} structureData={structureData} />
            <Verdict verdict={structureData?.verdict} healthScore={healthScore} ecoScore={ecoScore} note={notes[0]} />
            <AllergyPanel allergens={detectedAllergens || []} preferences={userPreferences || {}} />
            <RiskChecklist benefits={benefits} notes={notes.slice(1)} />
            <NutritionSnapshot nutrition={structureData?.nutritional_facts} />
            <IngredientBreakdown ingredients={structureData?.ingredients} />
            <AdditivesRadar ingredients={structureData?.ingredients} />
            <EnvironmentalPanel ecoData={structureData} />
            <CompliancePanel data={structureData?.other_info || {}} />

            <p className="hint text-center">Data extracted by AI. Always verify with the physical label.</p>
            <div className="text-center mt-2">
                <Link to="/scan" className="btn-primary"><ScanLine size={18} /> Scan another product</Link>
            </div>

            <ChatbotWidget key={scanId} scanId={scanId} />
        </div>
    );
};

export default Results;
