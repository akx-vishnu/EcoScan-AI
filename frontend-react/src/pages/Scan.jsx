import React, { useRef, useState, useCallback, useEffect } from 'react';
import Webcam from 'react-webcam';
import { useNavigate } from 'react-router-dom';
import { scanProduct } from '../api/client';
import AnimatedCard from '../components/AnimatedCard';
import Loader from '../components/Loader';
import { Camera, Upload, Repeat, CheckCircle, Crop as CropIcon } from 'lucide-react';
import Cropper from 'react-easy-crop';
import { getCroppedImg, shrinkImage } from '../utils/cropUtils';
import '../styles/Scan.css';

const STEPS = ['Reading the label…', 'Checking ingredients…', 'Matching your profile…', 'Almost done…'];

const Analyzing = ({ image }) => {
    const [step, setStep] = useState(0);
    useEffect(() => {
        const timer = setInterval(() => setStep(s => Math.min(s + 1, STEPS.length - 1)), 4000);
        return () => clearInterval(timer);
    }, []);

    return (
        <div className="scan-loader" role="status">
            <div className="text-center">
                <img src={image} alt="" style={{ maxWidth: '200px', maxHeight: '200px', borderRadius: '12px', opacity: 0.6 }} />
                <Loader text={STEPS[step]} />
            </div>
        </div>
    );
};

const Scan = () => {
    const webcamRef = useRef(null);
    const [imgSrc, setImgSrc] = useState(null); // The final image to analyze (cropped)
    const [originalImgSrc, setOriginalImgSrc] = useState(null); // The raw input for cropping
    const [isScanning, setIsScanning] = useState(false);
    const [useCamera, setUseCamera] = useState(true);
    const [cameraBlocked, setCameraBlocked] = useState(false);
    const [cameraReady, setCameraReady] = useState(false);
    const [isCropping, setIsCropping] = useState(false);
    const [dragging, setDragging] = useState(false);
    const [error, setError] = useState('');

    const [crop, setCrop] = useState({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(1);
    const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);

    const navigate = useNavigate();

    const setImage = (src) => {
        setOriginalImgSrc(src);
        setImgSrc(src);
        setIsCropping(false);
        setError('');
    };

    const capture = () => {
        const shot = webcamRef.current?.getScreenshot();
        if (shot) setImage(shot);
    };

    const resetCrop = () => {
        setIsCropping(false);
        setZoom(1);
        setCrop({ x: 0, y: 0 });
    };

    const retake = () => {
        setImgSrc(null);
        setOriginalImgSrc(null);
        setCameraReady(false);
        setError('');
        resetCrop();
    };

    const readFile = (file) => {
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            setError('Please choose an image file.');
            return;
        }
        const reader = new FileReader();
        reader.onloadend = () => setImage(reader.result);
        reader.readAsDataURL(file);
    };

    const onCropComplete = useCallback((_, pixels) => setCroppedAreaPixels(pixels), []);

    const applyCrop = async () => {
        try {
            const blob = await getCroppedImg(originalImgSrc, croppedAreaPixels);
            setImgSrc(URL.createObjectURL(blob));
            setIsCropping(false);
        } catch (e) {
            console.error(e);
            setError('Could not crop the image. Please try again.');
        }
    };

    const processScan = async () => {
        setError('');
        setIsScanning(true);
        try {
            const blob = await shrinkImage(imgSrc);
            const result = await scanProduct(new File([blob], 'scan.jpg', { type: 'image/jpeg' }));
            if (result.success) {
                navigate(`/results/${result.data.scanId}`);
                return;
            }
            setError(result.message || 'Scan failed. Please try again.');
        } catch (e) {
            console.error('Scan error:', e);
            setError('Could not read that image. Try another photo.');
        }
        setIsScanning(false);
    };

    if (isScanning) return <Analyzing image={imgSrc} />;

    const cameraOn = useCamera && !cameraBlocked;

    return (
        <div className="scan-container">
            <AnimatedCard title={isCropping ? 'Adjust image' : 'Scan a product'}>
                {!imgSrc && (
                    <>
                        <p className="scan-hint">
                            Fill the frame with the ingredients list, in good light and without glare.
                        </p>
                        <div className="scan-toggle">
                            <button
                                type="button"
                                className={`btn-secondary ${cameraOn ? 'active' : ''}`}
                                aria-pressed={cameraOn}
                                onClick={() => { setUseCamera(true); setCameraBlocked(false); setCameraReady(false); }}
                            >
                                <Camera size={20} /> Camera
                            </button>
                            <button
                                type="button"
                                className={`btn-secondary ${!cameraOn ? 'active' : ''}`}
                                aria-pressed={!cameraOn}
                                onClick={() => setUseCamera(false)}
                            >
                                <Upload size={20} /> Upload
                            </button>
                        </div>
                        {useCamera && cameraBlocked && (
                            <p className="scan-hint" role="status">
                                The camera isn't available. Allow it in your browser, or upload a photo below.
                            </p>
                        )}
                    </>
                )}

                {error && <div className="error-message" role="alert">{error}</div>}

                <div className="scan-preview">
                    {isCropping ? (
                        <div className="crop-wrapper">
                            <div className="crop-container">
                                <Cropper
                                    image={originalImgSrc}
                                    crop={crop}
                                    zoom={zoom}
                                    onCropChange={setCrop}
                                    onCropComplete={onCropComplete}
                                    onZoomChange={setZoom}
                                />
                            </div>
                            <div className="controls">
                                <label className="slider-container">
                                    <span className="slider-label">Zoom</span>
                                    <input
                                        type="range" value={zoom} min={1} max={3} step={0.1} className="slider"
                                        onChange={(e) => setZoom(Number(e.target.value))}
                                    />
                                </label>
                            </div>
                        </div>
                    ) : imgSrc ? (
                        <img src={imgSrc} alt="Your photo of the label" />
                    ) : cameraOn ? (
                        <Webcam
                            audio={false}
                            ref={webcamRef}
                            screenshotFormat="image/jpeg"
                            screenshotQuality={0.95}
                            minScreenshotWidth={1280}
                            minScreenshotHeight={720}
                            videoConstraints={{ facingMode: 'environment' }}
                            onUserMedia={() => setCameraReady(true)}
                            onUserMediaError={() => setCameraBlocked(true)}
                        />
                    ) : (
                        <label
                            className={`dropzone ${dragging ? 'dragging' : ''}`}
                            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                            onDragLeave={() => setDragging(false)}
                            onDrop={(e) => { e.preventDefault(); setDragging(false); readFile(e.dataTransfer.files[0]); }}
                        >
                            <Upload size={48} />
                            <strong>Choose a photo</strong>
                            <span className="hint">or drag it here (JPG, PNG or WEBP)</span>
                            <input type="file" accept="image/*" onChange={(e) => readFile(e.target.files[0])} />
                        </label>
                    )}
                </div>

                <div className="scan-actions">
                    {isCropping ? (
                        <>
                            <button type="button" onClick={resetCrop} className="btn-secondary">
                                <Repeat size={20} /> Cancel
                            </button>
                            <button type="button" onClick={applyCrop} className="btn-primary">
                                <CheckCircle size={20} /> Done
                            </button>
                        </>
                    ) : imgSrc ? (
                        <>
                            <button type="button" onClick={retake} className="btn-secondary">
                                <Repeat size={20} /> Retake
                            </button>
                            <button type="button" onClick={() => setIsCropping(true)} className="btn-secondary">
                                <CropIcon size={20} /> Crop
                            </button>
                            <button type="button" onClick={processScan} className="btn-primary">
                                <CheckCircle size={20} /> Analyze
                            </button>
                        </>
                    ) : (
                        cameraOn && (
                            <button type="button" onClick={capture} className="btn-primary capture-btn" disabled={!cameraReady} aria-label="Take photo">
                                <Camera size={32} />
                            </button>
                        )
                    )}
                </div>
            </AnimatedCard>
        </div>
    );
};

export default Scan;
