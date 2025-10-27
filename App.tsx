
import React, { useState, useCallback } from 'react';
import { Header } from './components/Header';
import { UploadCard } from './components/UploadCard';
import { SettingsPanel } from './components/SettingsPanel';
import { ImageGallery } from './components/ImageGallery';
import { Footer } from './components/Footer';
import { Spinner } from './components/Spinner';
import { ErrorAlert } from './components/ErrorAlert';
import { generateImages } from './services/geminiService';
import { GenerationSettings } from './types';
import { fileToBase64 } from './utils/file';

const initialSettings: GenerationSettings = {
  prompt: 'A clean editorial portrait with soft gold tones',
  numImages: 1,
  aspectRatio: '1:1',
  enhanceResolution: false,
};

const App: React.FC = () => {
  const [settings, setSettings] = useState<GenerationSettings>(initialSettings);
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [referencePreview, setReferencePreview] = useState<string | null>(null);
  const [generatedImages, setGeneratedImages] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([]);

  const handleFileChange = useCallback((file: File | null) => {
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        setError('File size cannot exceed 10MB.');
        setReferenceFile(null);
        setReferencePreview(null);
        return;
      }
      setError(null);
      setReferenceFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setReferencePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      setReferenceFile(null);
      setReferencePreview(null);
    }
  }, []);
  
  const handleStartOver = useCallback(() => {
    setSettings(initialSettings);
    setReferenceFile(null);
    setReferencePreview(null);
    setGeneratedImages([]);
    setHistory([]);
    setError(null);
  }, []);

  const handleGenerate = useCallback(async () => {
    if (!referenceFile) {
      setError('Please upload a reference photo first.');
      return;
    }

    setIsLoading(true);
    setError(null);
    setGeneratedImages([]);

    try {
      const base64Image = await fileToBase64(referenceFile);
      const mimeType = referenceFile.type;
      
      let creativePrompt = settings.prompt;
      if (settings.enhanceResolution) {
        creativePrompt += ' Hyperrealistic, 8k, detailed, professional photography, ultra-realistic details.';
      }
      
      setLoadingMessage(`Generating ${settings.numImages} AI twin(s)... This may take a moment.`);
      
      const images = await generateImages(
        base64Image,
        mimeType,
        creativePrompt,
        settings.numImages,
        settings.aspectRatio
      );

      setGeneratedImages(images);
      setHistory(prevHistory => [...images, ...prevHistory]);

    } catch (err: any) {
      console.error(err);
      let detailedMessage = err.message || 'Please try again.';
      if (detailedMessage.includes('IMAGE_OTHER') || detailedMessage.includes('blocked')) {
        detailedMessage = "The AI's safety system blocked this request, even after an automatic retry. For best results, try a different reference photo (e.g., with clearer lighting, a simpler background, or a non-direct gaze).";
      }
      setError(`Generation failed. ${detailedMessage}`);
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  }, [referenceFile, settings]);

  return (
    <div className="min-h-screen flex flex-col items-center p-4 sm:p-6 lg:p-8">
      <Header />
      <main className="w-full max-w-7xl flex-grow flex flex-col items-center">
        
        <div className="w-full flex flex-col lg:flex-row justify-center items-start gap-10">
          {/* --- LEFT DESCRIPTION SECTION --- */}
          <section className="flex flex-col justify-center text-left lg:max-w-sm w-full lg:w-1/3">
            <h2
              className="text-xl font-semibold mb-3 text-metallic-gold"
              style={{
                fontFamily: "'Playfair Display', serif",
              }}
            >
              Build Your Digital AI Twin
            </h2>

            <p className="text-sm text-neutral-700 leading-relaxed mb-3">
              Create your own <strong>AI Twin</strong> — a consistent, brand-aligned version of you that’s ready for every
              platform, campaign, or visual story. Upload one image, add your creative prompt, and watch AI craft professional
              portraits that mirror your personal style, tone, and brand identity.
            </p>

            <ul className="text-sm text-neutral-700 space-y-1 mb-4">
              <li>💫 <strong>Upload:</strong> Start with a clear photo of yourself or your brand model.</li>
              <li>🎨 <strong>Prompt:</strong> Describe your vision — from editorial to lifestyle, fashion, or business.</li>
              <li>⚡ <strong>Generate:</strong> Gemini 2.5 and NanoBanana bring your digital twin to life — consistent,
                cinematic, and brand-perfect.</li>
            </ul>

            <p className="text-xs text-neutral-500 italic">
              Tip: Use neutral lighting and minimal backgrounds for best consistency across AI Twin generations.
            </p>
          </section>

          {/* --- RIGHT INTERACTIVE SECTION --- */}
          <div className="w-full lg:w-2/3 flex flex-col md:flex-row gap-8">
              {/* Left side of interactive section (Upload + Settings) */}
              <div className="w-full md:w-1/2 flex flex-col gap-8">
                  <UploadCard 
                      referencePreview={referencePreview}
                      onFileChange={handleFileChange}
                      disabled={isLoading}
                  />
                  <SettingsPanel 
                      settings={settings} 
                      setSettings={setSettings} 
                      disabled={isLoading}
                  />
                  <div className="flex flex-col gap-4">
                      <button
                        onClick={handleGenerate}
                        disabled={isLoading || !referenceFile}
                        className="w-full bg-metallic-gold text-white font-bold py-4 px-6 rounded-2xl hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed text-lg"
                      >
                        {isLoading ? 'Generating...' : 'Generate AI Twin'}
                      </button>
                      <button
                        onClick={handleStartOver}
                        disabled={isLoading}
                        className="w-full bg-transparent border-2 border-metallic-gold text-metallic-gold font-bold py-4 px-6 rounded-2xl hover:bg-metallic-gold hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-lg"
                      >
                        Start Over
                      </button>
                  </div>
                  {error && <ErrorAlert message={error} />}
              </div>

              {/* Right side of interactive section (Gallery) */}
              <div className="w-full md:w-1/2">
                  {isLoading ? (
                      <Spinner message={loadingMessage} />
                  ) : (
                      <ImageGallery images={generatedImages} />
                  )}
              </div>
          </div>
        </div>
        
        {/* --- GENERATION HISTORY SECTION --- */}
        {history.length > 0 && (
          <section className="mt-16 w-full text-left">
            <h3
              className="text-2xl font-semibold mb-4 text-metallic-gold"
              style={{
                fontFamily: "'Playfair Display', serif",
              }}
            >
              Generation History
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
              {history.map((item, index) => {
                const imageUrl = `data:image/jpeg;base64,${item}`;
                const downloadFileName = `RADD-AI-Twin-History-${history.length - index}.jpg`;
                return (
                  <div
                    key={index}
                    className="relative group rounded-xl overflow-hidden shadow-sm border border-neutral-200/80 hover:shadow-lg transition-all duration-300 aspect-square"
                  >
                    <img
                      src={imageUrl}
                      alt={`AI Twin History ${history.length - index}`}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex justify-center items-center transition-opacity duration-300">
                      <button
                        onClick={() => {
                          const link = document.createElement('a');
                          link.href = imageUrl;
                          link.download = downloadFileName;
                          document.body.appendChild(link);
                          link.click();
                          document.body.removeChild(link);
                        }}
                        className="text-white text-sm bg-metallic-gold px-4 py-2 rounded-full shadow-lg hover:opacity-90 transition-opacity"
                        aria-label={`Download image ${history.length - index}`}
                      >
                        Download
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

      </main>
      <Footer />
    </div>
  );
};

export default App;
