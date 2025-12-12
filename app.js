class TactileGridApp {
    constructor() {
        this.objects = [];
        this.matrix = [];
        this.gridSize = 30;
        this.canvas = document.getElementById('matrixCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.cellSize = 20;
        this.audioContext = null;
        this.currentOscillator = null;
        this.currentGain = null;
        this.soundEnabled = false;
        this.decayTime = 0.2; // increasing this makes the sound really bad for some reason
        this.attackTime = 0.03; // 30ms attack time
        this.baseVolume = 0.1; // Base volume level
        this.soundEnabled = false;
        this.currentHoverObject = null;
        this.originalImage = null;
        this.editedObjectId = null;
        this.prevSoundDepth = 0;
        //disparity calculation
        this.leftImage = null;
        this.rightImage = null;
        this.disparityMap = null;
        this.depthMap = null;
        
        this.setupButtonListeners();
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.updateGridDisplay();
        this.updateExportPreview();
        this.setupStereoListeners();
    }

    setupButtonListeners() {
        // Process Image button
        document.getElementById('processImageBtn')?.addEventListener('click', () => {
            this.processImage();
        });
        
        // Randomize Depths button
        document.getElementById('randomizeDepthsBtn')?.addEventListener('click', () => {
            this.randomizeDepths();
        });
        
        // Clear Canvas button
        document.getElementById('clearCanvasBtn')?.addEventListener('click', () => {
            this.clearCanvas();
        });
        
        // Export Matrix button
        document.getElementById('exportMatrixBtn')?.addEventListener('click', () => {
            this.exportMatrix();
        });
        
        // Sound Toggle button
        document.getElementById('soundToggle')?.addEventListener('click', () => {
            this.toggleSound();
        });
        
        // Compute Disparity button
        document.getElementById('computeDisparityBtn')?.addEventListener('click', () => {
            this.computeDisparity();
        });
        
        document.getElementById('saveObjectBtn')?.addEventListener('click', () => {
            this.saveObjectChanges();
        });

        document.getElementById('useDepthMapBtn')?.addEventListener('click', () => {
            this.useDepthMapForGrid();
        });

        document.getElementById('processDepthMapBtn')?.addEventListener('click', () => {
            this.processDepthMapFromDisparity();
        });
        
    }

    //Set up all eveent listeners that will be used
    setupEventListeners() {
        // File upload
        const uploadArea = document.getElementById('uploadArea');
        const fileInput = document.getElementById('imageInput');
        
        uploadArea.addEventListener('click', () => fileInput.click());
        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.style.background = 'rgba(67, 97, 238, 0.1)';
        });
        uploadArea.addEventListener('dragleave', () => {
            uploadArea.style.background = 'rgba(67, 97, 238, 0.05)';
        });
        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.style.background = 'rgba(67, 97, 238, 0.05)';
            if (e.dataTransfer.files.length) {
                this.handleImageUpload(e.dataTransfer.files[0]);
            }
        });
        
        fileInput.addEventListener('change', (e) => {
            if (e.target.files.length) {
                this.handleImageUpload(e.target.files[0]);
            }
        });

         let disparityRangeSliderText = document.getElementById("disparityValue")

        document.getElementById("disparityRange")?.addEventListener('input', (e) => {
            let num = parseInt(e.target.value);
            disparityRangeSliderText.textContent = num.toString();
        })

        let blockSizeText = document.getElementById("blockSizeValue")

        document.getElementById("blockSize")?.addEventListener('input', (e) => {
            let num = parseInt(e.target.value);
            blockSizeText.textContent = num.toString();
        })

        let smoothnessText = document.getElementById("smoothnessValue")

        document.getElementById("smoothness")?.addEventListener('input', (e) => {
            let num = parseInt(e.target.value);
            smoothnessText.textContent = num.toString();
        }) 

        
        let objectSizeText = document.getElementById("minSizeValue")

        document.getElementById("minObjectSize")?.addEventListener('input', (e) => {
            let num = parseInt(e.target.value);
            objectSizeText.textContent = num.toString() + " px";
        })  
        
        let sensitivityValueText = document.getElementById("sensitivityValue")

        document.getElementById("edgeSensitivity")?.addEventListener('input', (e) => {
            let num = parseInt(e.target.value);
            sensitivityValueText.textContent = num.toString();
        }) 
        
        let depthRangeText = document.getElementById("depthRangeValue")

        document.getElementById("depthRange")?.addEventListener('input', (e) => {
            let num = parseInt(e.target.value);
            depthRangeText.textContent = num.toString() + " mm";
        })   

        


        // Grid size slider
        document.getElementById('gridSize').addEventListener('input', (e) => {
            this.gridSize = parseInt(e.target.value);
            document.getElementById('gridSizeValue').textContent = `${this.gridSize}×${this.gridSize}`;
            document.getElementById('gridDimensions').textContent = `${this.gridSize}×${this.gridSize}`;
            this.updateGridDisplay();
        });

        // Edge sensitivity slider


        // Canvas hover for sound
        this.canvas.addEventListener('mousemove', (e) => {
            this.handleCanvasHover(e);
        });

        this.canvas.addEventListener('mouseleave', () => {
            this.stopSound();
        });

    }
    
    //stero image upload for depth calculation
    setupStereoListeners() {
        const leftUpload = document.getElementById('leftUploadArea');
        const rightUpload = document.getElementById('rightUploadArea');
        const leftInput = document.getElementById('leftImageInput');
        const rightInput = document.getElementById('rightImageInput');
        
        leftUpload.addEventListener('click', () => leftInput.click());
        rightUpload.addEventListener('click', () => rightInput.click());
        
        leftInput.addEventListener('change', (e) => {
            if (e.target.files.length) {
                this.loadStereoImage(e.target.files[0], 'left');
            }
        });
        
        rightInput.addEventListener('change', (e) => {
            if (e.target.files.length) {
                this.loadStereoImage(e.target.files[0], 'right');
            }
        });

        

        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                this.originalImage = img;
                this.displayImagePreview(img);
                this.showStatus('Image loaded successfully', 'success');
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    }

    loadStereoImage(file, side) {
        if (!file.type.match('image.*')) {
            this.showStatus('Please upload an image file', 'error');
            return;
        }
        
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                if (side === 'left') {
                    this.leftImage = img;
                } else {
                    this.rightImage = img;
                }
                
                // Draw preview
                const canvasId = side === 'left' ? 'leftPreviewCanvas' : 'rightPreviewCanvas';
                const canvas = document.getElementById(canvasId);
                const ctx = canvas.getContext('2d');
                
                // Fit image to canvas
                const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
                const width = img.width * scale;
                const height = img.height * scale;
                const x = (canvas.width - width) / 2;
                const y = (canvas.height - height) / 2;
                
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, x, y, width, height);
                
                this.showStatus(`${side} image loaded`, 'success');
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    }

    //Disparity computation
    computeDisparity() {
        if (!this.leftImage || !this.rightImage) {
            this.showStatus('Please upload both left and right images', 'error');
            return;
        }
        //console.log("entered computation")
        //TODO: tweak
        
        const button = document.querySelector('.btn-warning');
        const originalText = button.innerHTML;;
        button.innerHTML = 'Computing...';
        // Process in a web worker to avoid blocking UI
        setTimeout(() => {
            try {
                const startTime = performance.now();
                
                // Get parameters
                const numDisparities = parseInt(document.getElementById('disparityRange').value);
                const blockSize = parseInt(document.getElementById('blockSize').value);
                const smoothness = parseInt(document.getElementById('smoothness').value);
                
                // Convert images to grayscale
                const leftGray = this.imageToGrayscale(this.leftImage);
                const rightGray = this.imageToGrayscale(this.rightImage);
                
                // Ensure both images are same size
                const width = Math.min(leftGray.width, rightGray.width);
                const height = Math.min(leftGray.height, rightGray.height);
                
                // Get pixel data
                const leftData = this.getImageData(leftGray, width, height);
                const rightData = this.getImageData(rightGray, width, height);
                
                // Compute disparity map using block matching algorithm
                this.disparityMap = this.stereoBlockMatching(
                    leftData, 
                    rightData, 
                    width, 
                    height, 
                    numDisparities, 
                    blockSize
                );
                
                // Apply smoothing
                console.log("Starting...");
                if (smoothness > 0) {
                    this.disparityMap = this.smoothDisparityMap(this.disparityMap, width, height, smoothness);
                }
                // console.log("Finished Smoothing");
                // Convert disparity to depth map
                this.depthMap = this.disparityToDepth(this.disparityMap, width, height);
                // console.log("Finished disparity depth");
                // Downsample to grid size
                const gridDepth = this.downsampleToGrid(this.depthMap, width, height, this.gridSize);
                
                // Update matrix with depth data
                this.updateMatrixFromDepth(gridDepth);
                
                
                const endTime = performance.now();
                const processingTime = Math.round(endTime - startTime);
                
                this.showStatus(`Disparity computed in ${processingTime}ms`, 'success');
                
                // Show depth map modal
                this.showDepthMapModal();
                
            } catch (error) {
                console.error('Disparity computation error:', error);
                this.showStatus('Error computing disparity map', 'error');
            } finally {
                // Restore button
                button.innerHTML = originalText;
                // button.classList.remove('loading-disparity');
            }
        }, 50); // Small delay to show loading state
    }

    //Basic grayscaling to avoid using cv2 (little documentation for it)
    imageToGrayscale(image) {
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const ctx = canvas.getContext('2d');
        
        ctx.drawImage(image, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        
        // Convert to grayscale
        for (let i = 0; i < data.length; i += 4) {
            const avg = (data[i] + data[i + 1] + data[i + 2]) / 3;
            data[i] = avg;     // R
            data[i + 1] = avg; // G
            data[i + 2] = avg; // B
            // Alpha stays the same
        }
        
        ctx.putImageData(imageData, 0, 0);
        return canvas;
    }

    getImageData(canvas, width, height) {
        const ctx = canvas.getContext('2d');
        const imageData = ctx.getImageData(0, 0, width, height);
        const data = imageData.data;
        
        // Extract grayscale values (already grayscale, just take red channel)
        const grayscale = new Uint8Array(width * height);
        for (let i = 0, j = 0; i < data.length; i += 4, j++) {
            grayscale[j] = data[i];
        }
        
        return grayscale;
    }

    //main block matching algorithm for disparity
    stereoBlockMatching(left, right, width, height, numDisparities, blockSize) {
        const halfBlock = Math.floor(blockSize / 2);
        const disparityMap = new Int16Array(width * height);
        
        // Precompute sum of absolute differences (SAD) for each pixel
        for (let y = halfBlock; y < height - halfBlock; y++) {
            for (let x = halfBlock; x < width - halfBlock; x++) {
                let minCost = Infinity;
                let bestDisparity = 0;
                
                // Search for best match in disparity range
                for (let d = 0; d < numDisparities && (x - d - halfBlock) >= 0; d++) {
                    let cost = 0;
                    
                    // Compute SAD cost for this block
                    for (let by = -halfBlock; by <= halfBlock; by++) {
                        for (let bx = -halfBlock; bx <= halfBlock; bx++) {
                            //console.log(bx + y)
                            //console.log(leftVal + rightVal)
                            const leftIdx = (y + by) * width + (x + bx);
                            const rightIdx = (y + by) * width + (x + bx - d);
                            
                            const leftVal = left[leftIdx];
                            const rightVal = right[rightIdx];
                            
                            cost += Math.abs(leftVal - rightVal);
                        }
                    }
                    
                    if (cost < minCost) {
                        minCost = cost;
                        bestDisparity = d;
                    }
                }
                
                disparityMap[y * width + x] = bestDisparity;
            }
            
            // Update progress for every 10th row
            //console.log(y)
            if (y % 10 === 0) {
                const progress = Math.round((y / height) * 100);
                const button = document.querySelector('.btn-warning');
                if (button) {
                    button.innerHTML = `<i class="fas fa-spinner fa-spin"></i> Computing... ${progress}%`;
                }
            }
        }
        
        return disparityMap;
    }

    //Smoothing application for disparity map using kernels
    smoothDisparityMap(disparityMap, width, height, smoothness) {
        const kernelSize = smoothness * 2 + 1;
        const halfKernel = Math.floor(kernelSize / 2);
        const smoothed = new Int16Array(width * height);
        
        // Simple box filter for smoothing
        for (let y = halfKernel; y < height - halfKernel; y++) {
            for (let x = halfKernel; x < width - halfKernel; x++) {
                let sum = 0;
                let count = 0;
                
                for (let ky = -halfKernel; ky <= halfKernel; ky++) {
                    for (let kx = -halfKernel; kx <= halfKernel; kx++) {
                        const idx = (y + ky) * width + (x + kx);
                        sum += disparityMap[idx];
                        count++;
                    }
                }
                
                smoothed[y * width + x] = Math.round(sum / count);
            }
        }
        
        return smoothed;
    }
    //convert disparity to depth
    disparityToDepth(disparityMap, width, height) {
        const depthMap = new Float32Array(width * height);
        
        // Find min and max disparity
        let minDisp = Infinity;
        let maxDisp = -Infinity;
        
        for (let i = 0; i < disparityMap.length; i++) {
            if (disparityMap[i] > 0) {
                //console.log(disparityMap[i])
                //TODO: return
                minDisp = Math.min(minDisp, disparityMap[i]);
                maxDisp = Math.max(maxDisp, disparityMap[i]);
            }
        }
        
        // Avoid division by zero
        const disparityRange = Math.max(1, maxDisp - minDisp);
        
        // Convert disparity to depth (inverse relationship)
        for (let i = 0; i < disparityMap.length; i++) {
            if (disparityMap[i] > 0) {
                // Normalize disparity to 0-1 range
                const normalized = (disparityMap[i] - minDisp) / disparityRange;
                // Convert to depth (closer objects = higher disparity = lower depth value)
                depthMap[i] = 100 * (1 - normalized);
            } else {
                depthMap[i] = 0;
            }
        }
        
        return depthMap;
    }
    //fit the calculated map onto pixel grid
    downsampleToGrid(depthMap, width, height, gridSize) {
        const grid = Array(gridSize).fill().map(() => Array(gridSize).fill(0));
        const cellWidth = width / gridSize;
        const cellHeight = height / gridSize;
        
        for (let gy = 0; gy < gridSize; gy++) {
            for (let gx = 0; gx < gridSize; gx++) {
                let sum = 0;
                let count = 0;
                
                // Average depth values in this grid cell
                const startX = Math.floor(gx * cellWidth);
                const endX = Math.floor((gx + 1) * cellWidth);
                const startY = Math.floor(gy * cellHeight);
                const endY = Math.floor((gy + 1) * cellHeight);
                
                for (let y = startY; y < endY && y < height; y++) {
                    for (let x = startX; x < endX && x < width; x++) {
                        const idx = y * width + x;
                        if (depthMap[idx] > 0) {
                            sum += depthMap[idx];
                            count++;
                        }
                    }
                }
                
                grid[gy][gx] = count > 0 ? Math.round(sum / count) : 0;
            }
        }
        
        return grid;
    }
    //create a matrix in order to display onto pixel grid
    updateMatrixFromDepth(depthGrid) {
        // Clear existing objects
        this.objects = [];
        
        // Create one object per pixel for now (can be optimized later)
        const colors = this.generateColors(this.gridSize * this.gridSize);
        let colorIndex = 0;
        
        for (let y = 0; y < this.gridSize; y++) {
            for (let x = 0; x < this.gridSize; x++) {
                const depth = depthGrid[y][x];
                if (depth > 0) {
                    const object = {
                        id: this.objects.length,
                        pixels: [{x, y}],
                        depth: depth,
                        color: colors[colorIndex % colors.length]
                    };
                    this.objects.push(object);
                    colorIndex++;
                }
            }
        }
        
        // Regenerate matrix and render
        this.generateMatrixFromObjects();
        this.renderMatrix();
        this.updateExportPreview();
    }

    showDepthMapModal() {
        // Render visualizations
        this.renderFullDisparityMap();
        this.renderFullDepthMap();
    }
    //self explanatory
    renderFullDisparityMap() {
        const canvas = document.getElementById('fullDisparityCanvas');
        const ctx = canvas.getContext('2d');
        const width = canvas.width;
        const height = canvas.height;
        
        ctx.clearRect(0, 0, width, height);
        
        // Find max disparity for normalization
        let maxDisp = 1;
        for (let i = 0; i < this.disparityMap.length; i++) {
            maxDisp = Math.max(maxDisp, this.disparityMap[i]);
        }
        
        // Draw disparity map
        const imageData = ctx.createImageData(width, height);
        
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const srcX = Math.floor((x / width) * this.leftImage.width);
                const srcY = Math.floor((y / height) * this.leftImage.height);
                const idx = srcY * this.leftImage.width + srcX;
                
                const disparity = this.disparityMap[idx];
                const normalized = disparity / maxDisp;
                
                const pixelIndex = (y * width + x) * 4;
                
                // Red-blue colormap
                imageData.data[pixelIndex] = Math.round(255 * normalized);     // R
                imageData.data[pixelIndex + 1] = Math.round(100 * (1 - normalized)); // G
                imageData.data[pixelIndex + 2] = Math.round(255 * (1 - normalized)); // B
                imageData.data[pixelIndex + 3] = 255; // Alpha
            }
        }
        
        ctx.putImageData(imageData, 0, 0);
    }


    renderFullDepthMap() {
        const canvas = document.getElementById('fullDepthCanvas');
        const ctx = canvas.getContext('2d');
        const width = canvas.width;
        const height = canvas.height;
        
        ctx.clearRect(0, 0, width, height);
        
        // Create depth visualization
        const imageData = ctx.createImageData(width, height);
        
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const srcX = Math.floor((x / width) * this.leftImage.width);
                const srcY = Math.floor((y / height) * this.leftImage.height);
                const idx = srcY * this.leftImage.width + srcX;
                
                const depth = this.depthMap[idx];
                
                const pixelIndex = (y * width + x) * 4;
                
                // Color based on depth
                if (depth < 33) {
                    // Blue for far objects
                    imageData.data[pixelIndex] = 255;
                    imageData.data[pixelIndex + 1] = 0;
                    // imageData.data[pixelIndex + 2] = Math.round(255 * (depth / 33));
                    imageData.data[pixelIndex + 2] = 0;
                } else if (depth < 66) {
                    // Green for mid objects
                    imageData.data[pixelIndex] = 0;
                    // imageData.data[pixelIndex + 1] = Math.round(255 * ((depth - 33) / 33));
                    imageData.data[pixelIndex + 1] = 255;
                    imageData.data[pixelIndex + 2] = 0;
                } else {
                    // Red for near objects
                    // imageData.data[pixelIndex] = Math.round(255 * ((depth - 66) / 34));
                    imageData.data[pixelIndex] = 0;
                    imageData.data[pixelIndex + 1] = 0;
                    imageData.data[pixelIndex + 2] = 255;
                }
                
                imageData.data[pixelIndex + 3] = 255; // Alpha
            }
        }
        
        ctx.putImageData(imageData, 0, 0);
    }


    //image upload application
    handleImageUpload(file) {
        if (!file.type.match('image.*')) {
            this.showStatus('Please upload an image file', 'error');
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                this.originalImage = img;
                this.displayImagePreview(img);
                this.showStatus('Image loaded successfully', 'success');
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    }

    displayImagePreview(img) {
        const preview = document.getElementById('imagePreview');
        preview.innerHTML = `<img src="${img.src}" alt="Uploaded Image">`;
    }

    processImage() {
        if (!this.originalImage) {
            this.showStatus('Please upload an image first', 'error');
            return;
        }

        const startTime = performance.now();
        this.showStatus('Processing image...', 'info');
        
        // Create a temporary canvas for image processing
        const tempCanvas = document.createElement('canvas');
        const tempCtx = tempCanvas.getContext('2d');
        
        //iinterpolate pixels based on resizing factor (if 5,5 grid size and factor 2 then pixeel (4,4) is to initerpolate (8,8) depth)
        // var depthCanvas = document.getElementById("fullDepthCanvas");
        // Resize image to grid size
        tempCanvas.width = this.gridSize;
        tempCanvas.height = this.gridSize;
        tempCtx.drawImage(this.originalImage, 0, 0, this.gridSize, this.gridSize);

        
        
        const imageData = tempCtx.getImageData(0, 0, this.gridSize, this.gridSize);
        const pixels = imageData.data;
        
        // Convert to grayscale and detect edges
        const grayMatrix = [];
        for (let y = 0; y < this.gridSize; y++) {
            grayMatrix[y] = [];
            for (let x = 0; x < this.gridSize; x++) {
                const idx = (y * this.gridSize + x) * 4;
                const r = pixels[idx];
                const g = pixels[idx + 1];
                const b = pixels[idx + 2];
                // Convert to grayscale
                grayMatrix[y][x] = 0.299 * r + 0.587 * g + 0.114 * b;
            }
        }
        
        // Edge detection using Sobel operator
        const edges = this.detectEdges(grayMatrix);
        
        // Find objects using flood fill
        this.objects = this.findObjects(edges, grayMatrix);
        
        // Generate matrix
        this.generateMatrixFromObjects();
        
        // Render
        this.renderMatrix();
        
        const endTime = performance.now();
        const processingTime = Math.round(endTime - startTime);
        
        document.getElementById('processingTime').textContent = `Processing: ${processingTime}ms`;
        this.showStatus(`Found ${this.objects.length} objects`, 'success');
        document.getElementById('canvasOverlay').classList.add('hidden');
    }

    //manual detection of edges using sobel kernels
    detectEdges(grayMatrix) {
        const sensitivity = parseInt(document.getElementById('edgeSensitivity').value);
        const threshold = 50 + sensitivity * 20; // Adjust threshold based on sensitivity
        
        const edges = Array(this.gridSize).fill().map(() => Array(this.gridSize).fill(0));
        
        for (let y = 1; y < this.gridSize - 1; y++) {
            for (let x = 1; x < this.gridSize - 1; x++) {
                // Sobel kernels
                const gx = (
                    -1 * grayMatrix[y-1][x-1] + 0 * grayMatrix[y-1][x] + 1 * grayMatrix[y-1][x+1] +
                    -2 * grayMatrix[y][x-1]   + 0 * grayMatrix[y][x]   + 2 * grayMatrix[y][x+1] +
                    -1 * grayMatrix[y+1][x-1] + 0 * grayMatrix[y+1][x] + 1 * grayMatrix[y+1][x+1]
                );
                
                const gy = (
                    -1 * grayMatrix[y-1][x-1] + -2 * grayMatrix[y-1][x] + -1 * grayMatrix[y-1][x+1] +
                    0 * grayMatrix[y][x-1]    + 0 * grayMatrix[y][x]    + 0 * grayMatrix[y][x+1] +
                    1 * grayMatrix[y+1][x-1]  + 2 * grayMatrix[y+1][x]  + 1 * grayMatrix[y+1][x+1]
                );
                
                const magnitude = Math.sqrt(gx * gx + gy * gy);
                edges[y][x] = magnitude > threshold ? 255 : 0;
            }
        }
        
        return edges;
    }

    //naive method of finding objects after detecting edgees
    //we use a fill algorithm to keep track of objects

    findObjects(edges, grayMatrix) {
        const minObjectSize = parseInt(document.getElementById('minObjectSize').value);
        const visited = Array(this.gridSize).fill().map(() => Array(this.gridSize).fill(false));
        const objects = [];
        
        // Generate random colors for objects
        const colors = this.generateColors(20);
        let colorIndex = 0;
        
        for (let y = 0; y < this.gridSize; y++) {
            for (let x = 0; x < this.gridSize; x++) {
                if (!visited[y][x] && edges[y][x] === 0) {
                    const objectPixels = this.floodFill(x, y, edges, visited);
                    
                    if (objectPixels.length >= minObjectSize) {
                        const object = {
                            id: objects.length,
                            pixels: objectPixels,
                            depth: Math.floor(Math.random() * 100), // Random depth 0-100%
                            color: colors[colorIndex % colors.length],
                            avgBrightness: this.calculateAverageBrightness(objectPixels, grayMatrix)
                        };
                        objects.push(object);
                        colorIndex++;
                    }
                }
            }
        }
        
        return objects;
    }
    //todo wednesday: manual flood fill algorithm - 4 directions
    floodFill(startX, startY, edges, visited) {
        const pixels = [];
        const stack = [[startX, startY]];
        const objectValue = edges[startY][startX];
        
        while (stack.length > 0) {
            const [x, y] = stack.pop();
            
            if (x < 0 || x >= this.gridSize || y < 0 || y >= this.gridSize) continue;
            if (visited[y][x] || edges[y][x] !== objectValue) continue;
            
            visited[y][x] = true;
            pixels.push({x, y});
            
            // 4-directional fill
            stack.push([x + 1, y]);
            stack.push([x - 1, y]);
            stack.push([x, y + 1]);
            stack.push([x, y - 1]);
        }
        
        return pixels;
    }

    //store information onto object
    calculateAverageBrightness(pixels, grayMatrix) {
        let total = 0;
        for (const pixel of pixels) {
            total += grayMatrix[pixel.y][pixel.x];
        }
        return total / pixels.length;
    }
    //what colors to use to display depths
    generateColors(count) {
        const colors = [];
        for (let i = 0; i < count; i++) {
            const hue = (i * 137.508) % 360; // Golden angle distribution
            colors.push(`hsl(${hue}, 70%, 60%)`);
        }
        return colors;
    }
    //standard matrix creation from image upload
    generateMatrixFromObjects() {
        this.matrix = Array(this.gridSize).fill().map(() => Array(this.gridSize).fill(0));
        
        for (const object of this.objects) {
            for (const pixel of object.pixels) {
                this.matrix[pixel.y][pixel.x] = object.depth;
            }
        }
    }
    //process for converting depth map into pixel grid with objeccts
    processDepthMap(depthMap, originalWidth, originalHeight) {
        const startTime = performance.now();
        this.showStatus('Processing depth map...', 'info');
        const method = document.getElementById("downsampleMethod");
        try {
            // Get current grid size
            const gridSize = this.gridSize;
            
            // Method 1: Simple average downsampling (fastest)
            let downscaledDepth;
            if (method.value == "average"){

                downscaledDepth = this.downsampleDepthMapAverage(
                depthMap, 
                originalWidth, 
                originalHeight, 
                gridSize
            )}
            else{
            // Method 2: smart edge conserving
                downscaledDepth = this.downsampleDepthMapSmart(
                depthMap, 
                originalWidth, 
                originalHeight, 
                gridSize)
                
            }
            
            //finally assing depths to grid size
            this.assignDepthsToGrid(downscaledDepth);
            
            // Update visualization
            this.renderMatrix();
            this.updateExportPreview();
            
            const endTime = performance.now();
            const processingTime = Math.round(endTime - startTime);
            
            this.showStatus(`Depth map processed in ${processingTime}ms`, 'success');
            
            
        } catch (error) {
            console.error('Depth map processing error:', error);
            this.showStatus('Error processing depth map', 'error');
        }
    }
    
    //naive sampling of depth map using average depth around a cell
    downsampleDepthMapAverage(depthMap, originalWidth, originalHeight, gridSize) {
        const grid = Array(gridSize).fill().map(() => Array(gridSize).fill(0));
        const cellWidth = originalWidth / gridSize;
        const cellHeight = originalHeight / gridSize;
        
        for (let gridY = 0; gridY < gridSize; gridY++) {
            for (let gridX = 0; gridX < gridSize; gridX++) {
                let sum = 0;
                let count = 0;
                
                // Calculate bounds for this grid cell
                const startX = Math.floor(gridX * cellWidth);
                const endX = Math.min(Math.floor((gridX + 1) * cellWidth), originalWidth);
                const startY = Math.floor(gridY * cellHeight);
                const endY = Math.min(Math.floor((gridY + 1) * cellHeight), originalHeight);
                
                // Sample points within the cell (use every 2nd pixel for speed)
                const sampleStep = Math.max(1, Math.floor(cellWidth / 4));
                
                for (let y = startY; y < endY; y += sampleStep) {
                    for (let x = startX; x < endX; x += sampleStep) {
                        const idx = y * originalWidth + x;
                        const depth = depthMap[idx];
                        
                        // Only count valid depth values
                        if (depth > 0 && depth <= 100) {
                            sum += depth;
                            count++;
                        }
                    }
                }
                
                // Assign average depth to grid cell
                grid[gridY][gridX] = count > 0 ? Math.round(sum / count) : 0;
            }
            
            // Update progress for every row
            if (gridY % 5 === 0) {
                const progress = Math.round((gridY / gridSize) * 100);
                this.showStatus(`Processing depth map... ${progress}%`, 'info');
            }
        }
        
        return grid;
    }
    
    //"smarter" edge preserving algorithm (takes longer so not best for larger images)
    detectObjectsFromDepth(depthMap, originalWidth, originalHeight, gridSize) {
        // First, downsample to grid size using maximum depth (to preserve features)
        const featureGrid = this.downsampleDepthMapMax(depthMap, originalWidth, originalHeight, gridSize);
        
        // Use flood fill to find objects with similar depths
        const objects = [];
        const visited = Array(gridSize).fill().map(() => Array(gridSize).fill(false));
        const depthTolerance = 15; // ±15% depth difference allowed within same object
        
        for (let y = 0; y < gridSize; y++) {
            for (let x = 0; x < gridSize; x++) {
                if (!visited[y][x] && featureGrid[y][x] > 0) {
                    const objectPixels = [];
                    const targetDepth = featureGrid[y][x];
                    
                    //console.log(targetDepth)
                    const stack = [[x, y]];
                    
                    while (stack.length > 0) {
                        const [cx, cy] = stack.pop();
                        
                        if (cx < 0 || cx >= gridSize || cy < 0 || cy >= gridSize) continue;
                        if (visited[cy][cx]) continue;
                        //console.log(stackerLength)
                        const currentDepth = featureGrid[cy][cx];
                        const depthDiff = Math.abs(currentDepth - targetDepth);
                        
                        if (depthDiff <= depthTolerance && currentDepth > 0) {
                            visited[cy][cx] = true;
                            objectPixels.push({x: cx, y: cy});
                            
                            // 4-directional expansion
                            stack.push([cx + 1, cy]);
                            stack.push([cx - 1, cy]);
                            stack.push([cx, cy + 1]);
                            stack.push([cx, cy - 1]);
                        }
                    }
                    
                    // Only create object if it has enough pixels
                    if (objectPixels.length >= 2) {
                        // Calculate average depth for the object
                        const avgDepth = Math.round(
                            objectPixels.reduce((sum, p) => sum + featureGrid[p.y][p.x], 0) / objectPixels.length
                        );
                        
                        const object = {
                            id: objects.length,
                            pixels: objectPixels,
                            depth: avgDepth,
                            color: this.generateColors(1)[0]
                        };
                        
                        objects.push(object);
                    }
                }
            }
        }
        
        // Handle isolated pixels (assign them to nearest object or create tiny objects)
        for (let y = 0; y < gridSize; y++) {
            for (let x = 0; x < gridSize; x++) {
                if (!visited[y][x] && featureGrid[y][x] > 0) {
                    // Find nearest object
                    let nearestObject = null;
                    let minDistance = Infinity;
                    
                    for (const obj of objects) {
                        for (const pixel of obj.pixels) {
                            const distance = Math.sqrt(Math.pow(pixel.x - x, 2) + Math.pow(pixel.y - y, 2));
                            if (distance < minDistance) {
                                minDistance = distance;
                                nearestObject = obj;
                            }
                        }
                    }
                    
                    if (nearestObject && minDistance < 3) {
                        // Add to nearest object
                        nearestObject.pixels.push({x, y});
                        // Recalculate average depth
                        const totalDepth = nearestObject.pixels.reduce((sum, p) => {
                            return sum + featureGrid[p.y][p.x];
                        }, 0);
                        nearestObject.depth = Math.round(totalDepth / nearestObject.pixels.length);
                    } else {
                        // Create new tiny object
                        const object = {
                            id: objects.length,
                            pixels: [{x, y}],
                            depth: featureGrid[y][x],
                            color: this.generateColors(1)[0]
                        };
                        objects.push(object);
                    }
                }
            }
        }
        
        return objects;
    }
    
    //for smarter edge preserving 
    downsampleDepthMapMax(depthMap, originalWidth, originalHeight, gridSize) {
        const grid = Array(gridSize).fill().map(() => Array(gridSize).fill(0));
        const cellWidth = originalWidth / gridSize;
        const cellHeight = originalHeight / gridSize;
        
        for (let gridY = 0; gridY < gridSize; gridY++) {
            for (let gridX = 0; gridX < gridSize; gridX++) {
                let maxDepth = 0;
                
                const startX = Math.floor(gridX * cellWidth);
                const endX = Math.min(Math.floor((gridX + 1) * cellWidth), originalWidth);
                const startY = Math.floor(gridY * cellHeight);
                const endY = Math.min(Math.floor((gridY + 1) * cellHeight), originalHeight);
                
                // Sample every pixel in cell
                for (let y = startY; y < endY; y++) {
                    for (let x = startX; x < endX; x++) {
                        const idx = y * originalWidth + x;
                        const depth = depthMap[idx];
                        
                        if (depth > maxDepth && depth <= 100) {
                            maxDepth = depth;
                        }
                    }
                }
                
                grid[gridY][gridX] = maxDepth;
            }
        }
        
        return grid;
    }
    
    assignDepthsToGrid(depthGrid) {
        this.objects = [];
        
        // Generate color palette
        const colors = this.generateColors(this.gridSize * this.gridSize);
        let colorIndex = 0;
        
        // Determine depth ranges for color coding
        const depthRanges = this.calculateDepthRanges(depthGrid);
        
        for (let y = 0; y < this.gridSize; y++) {
            for (let x = 0; x < this.gridSize; x++) {
                const depth = depthGrid[y][x];
                
                if (depth > 0) {
                    // Choose color based on depth range
                    const color = this.getDepthColor(depth, depthRanges);
                    
                    const object = {
                        id: this.objects.length,
                        pixels: [{x, y}],
                        depth: depth,
                        color: color
                    };
                    
                    this.objects.push(object);
                    colorIndex++;
                }
            }
        }
        
        // Update matrix
        this.generateMatrixFromObjects();
    }
    
    
    calculateDepthRanges(depthGrid) {
        const depths = [];
        
        for (let y = 0; y < this.gridSize; y++) {
            for (let x = 0; x < this.gridSize; x++) {
                if (depthGrid[y][x] > 0) {
                    depths.push(depthGrid[y][x]);
                }
            }
        }
        
        if (depths.length === 0) {
            return {
                min: 0,
                max: 100,
                range: 100
            };
        }
        
        depths.sort((a, b) => a - b);
        
        // Calculate quartiles for better color distribution
        const min = depths[0];
        const max = depths[depths.length - 1];
        const q1 = depths[Math.floor(depths.length * 0.25)];
        const median = depths[Math.floor(depths.length * 0.5)];
        const q3 = depths[Math.floor(depths.length * 0.75)];
        
        return {
            min,
            max,
            range: max - min,
            q1,
            median,
            q3
        };
    }
    
    //depth color
    getDepthColor(depth, depthRanges) {
        // Normalize depth to 0-1 range
        const normalized = (depth - depthRanges.min) / Math.max(1, depthRanges.range);
        
        // Color gradient from blue (far) to red (near)
        if (normalized < 0.33) {
            // Blue to cyan
            const r = 0;
            const g = Math.round(255 * (normalized / 0.33));
            const b = 255;
            return `rgb(${r}, ${g}, ${b})`;
        } else if (normalized < 0.66) {
            // Cyan to yellow
            const r = Math.round(255 * ((normalized - 0.33) / 0.33));
            const g = 255;
            const b = Math.round(255 * (1 - (normalized - 0.33) / 0.33));
            return `rgb(${r}, ${g}, ${b})`;
        } else {
            // Yellow to red
            const r = 255;
            const g = Math.round(255 * (1 - (normalized - 0.66) / 0.34));
            const b = 0;
            return `rgb(${r}, ${g}, ${b})`;
        }
    }
    
    
    downsampleDepthMapSmart(depthMap, originalWidth, originalHeight, gridSize) {
        const grid = Array(gridSize).fill().map(() => Array(gridSize).fill(0));
        const cellWidth = originalWidth / gridSize;
        const cellHeight = originalHeight / gridSize;
        
        // First pass: detect depth edges
        const edgeMap = this.detectDepthEdges(depthMap, originalWidth, originalHeight);
        
        for (let gridY = 0; gridY < gridSize; gridY++) {
            for (let gridX = 0; gridX < gridSize; gridX++) {
                const startX = Math.floor(gridX * cellWidth);
                const endX = Math.min(Math.floor((gridX + 1) * cellWidth), originalWidth);
                const startY = Math.floor(gridY * cellHeight);
                const endY = Math.min(Math.floor((gridY + 1) * cellHeight), originalHeight);
                
                const cellDepths = [];
                const cellEdges = [];
                
                // Collect depth values and edge information
                for (let y = startY; y < endY; y += 2) { // Sample every 2nd pixel
                    for (let x = startX; x < endX; x += 2) {
                        const idx = y * originalWidth + x;
                        const depth = depthMap[idx];
                        
                        if (depth > 0 && depth <= 100) {
                            cellDepths.push(depth);
                            cellEdges.push(edgeMap[idx]);
                        }
                    }
                }
                
                if (cellDepths.length === 0) {
                    grid[gridY][gridX] = 0;
                    continue;
                }
                
                // Check if this cell contains an edge
                const edgeCount = cellEdges.filter(e => e > 0.5).length;
                const edgeRatio = edgeCount / cellEdges.length;
                
                if (edgeRatio > 0.3) {
                    // Edge cell: use median to avoid noise
                    cellDepths.sort((a, b) => a - b);
                    grid[gridY][gridX] = cellDepths[Math.floor(cellDepths.length / 2)];
                } else {
                    // Smooth area: use weighted average (closer to center gets more weight)
                    let weightedSum = 0;
                    let weightSum = 0;
                    
                    for (let i = 0; i < cellDepths.length; i++) {
                        const weight = 1 - (cellEdges[i] || 0); // Less weight for edge pixels
                        weightedSum += cellDepths[i] * weight;
                        weightSum += weight;
                    }
                    
                    grid[gridY][gridX] = weightSum > 0 ? Math.round(weightedSum / weightSum) : 0;
                }
            }
        }
        
        return grid;
    }
    
    //smart algorithm: edge detection
    detectDepthEdges(depthMap, width, height) {
        const edgeMap = new Float32Array(depthMap.length);
        
        for (let y = 1; y < height - 1; y++) {
            for (let x = 1; x < width - 1; x++) {
                const idx = y * width + x;
                
                // Simple gradient calculation
                const dx = Math.abs(depthMap[idx + 1] - depthMap[idx - 1]);
                const dy = Math.abs(depthMap[idx + width] - depthMap[idx - width]);
                
                const gradient = Math.sqrt(dx * dx + dy * dy);
                
                // Normalize gradient to 0-1 range
                edgeMap[idx] = Math.min(gradient / 50, 1);
            }
        }
        
        return edgeMap;
    }
    
    processDepthMapFromDisparity() {
        if (!this.depthMap || !this.disparityMap) {
            this.showStatus('No depth map computed yet', 'error');
            return;
        }
        console.log("Processed");
        document.getElementById('canvasOverlay').classList.add('hidden');
        const originalWidth = this.leftImage.width;
        const originalHeight = this.leftImage.height;
        
        this.processDepthMap(this.depthMap, originalWidth, originalHeight);
    }


    renderMatrix() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Calculate cell size based on grid size
        this.cellSize = Math.min(600 / this.gridSize, 20);
        this.canvas.width = this.gridSize * this.cellSize;
        this.canvas.height = this.gridSize * this.cellSize;
        
        // Draw objects
        for (const object of this.objects) {
            this.ctx.fillStyle = object.color;
            for (const pixel of object.pixels) {
                this.ctx.fillRect(
                    pixel.x * this.cellSize,
                    pixel.y * this.cellSize,
                    this.cellSize,
                    this.cellSize
                );
            }
        }
        
        // Draw grid lines
        this.ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
        this.ctx.lineWidth = 1;
        
        for (let i = 0; i <= this.gridSize; i++) {
            // Vertical lines
            this.ctx.beginPath();
            this.ctx.moveTo(i * this.cellSize, 0);
            this.ctx.lineTo(i * this.cellSize, this.gridSize * this.cellSize);
            this.ctx.stroke();
            
            // Horizontal lines
            this.ctx.beginPath();
            this.ctx.moveTo(0, i * this.cellSize);
            this.ctx.lineTo(this.gridSize * this.cellSize, i * this.cellSize);
            this.ctx.stroke();
        }

    }

    //sound playing
    //https://stackoverflow.com/questions/71460284/web-audio-api-clicks-crackles-pops-distortion-noise-elimination-can-i-d
    //original implemementation had a lock of "clicks" and unpleasant sounds
    //so a smoothing function is introduced with time delays
    playSmoothSound(frequency, type = 'sine') {
        if (!this.soundEnabled || frequency <= 0) return;
        
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
        
        //WHYYYYYYYYYYYYYYYYYYYYYYYYYYYY
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
        
        this.stopCurrentSound();
        
        const osc = this.audioContext.createOscillator();
        const vol = this.audioContext.createGain();
        const compressor = this.audioContext.createDynamicsCompressor();
        
        // Store references
        this.currentOscillator = osc;
        this.currentGain = vol;
        
        // Configure compressor to smooth out dynamics
        compressor.threshold.value = -24;
        compressor.knee.value = 30;
        compressor.ratio.value = 12;
        compressor.attack.value = 0.003;
        compressor.release.value = 0.25;
        
        //set properties
        osc.frequency.value = frequency;
        osc.type = type;
        
        // Set initial volume to 0
        vol.gain.value = 0;
        
        // Create audio graph
        osc.connect(vol);
        vol.connect(compressor);
        compressor.connect(this.audioContext.destination);
        
        const now = this.audioContext.currentTime;
        
        vol.gain.setValueAtTime(0, now);
        vol.gain.exponentialRampToValueAtTime(this.baseVolume, now + this.attackTime);
        vol.gain.exponentialRampToValueAtTime(0.0001, now + this.decayTime);
        
        osc.start(now + 0.01);
        // osc.stop(now + this.decayTime + 0.01);
        
        osc.onended = () => {
            if (this.currentOscillator === osc) {
                this.currentOscillator = null;
                this.currentGain = null;
            }
        };
        
    }
    
    //stop sound
    stopCurrentSound() {
        if (this.currentOscillator && this.currentGain) {
            const now = this.audioContext.currentTime;
            
            // Schedule a quick fade out to avoid click
            this.currentGain.gain.cancelScheduledValues(now);
            this.currentGain.gain.setValueAtTime(this.currentGain.gain.value, now);
            this.currentGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);
            
            // Schedule oscillator to stop after fade out
            this.currentOscillator.stop(now + 0.03);
            
            this.currentOscillator = null;
            this.currentGain = null;
        }
    }
    
    
    playDepthSound(depth) {
        if (!this.soundEnabled || depth <= 0) {
            this.stopCurrentSound();
            return;
        }
        
        const frequency = 200 + (depth / 100) * 1800;
        this.playSmoothSound(frequency);
    }
    

    //hand hover over pixel grid to play sound
    //if each new mouse position is the same depth
    //as previous mouse movement, DONT PLAY A NEW SOUND
    //this greatly decreases the clicking nois 
    
    handleCanvasHover(event) {
        const rect = this.canvas.getBoundingClientRect();
        const x = Math.floor((event.clientX - rect.left) / this.cellSize);
        const y = Math.floor((event.clientY - rect.top) / this.cellSize);
        
        if (x >= 0 && x < this.gridSize && y >= 0 && y < this.gridSize) {
            const depth = this.matrix[y][x] || 0;
            if (depth != this.prevSoundDepth){
                document.getElementById('frequencyDisplay').textContent = 
                `Frequency: ${Math.round(this.depthToFrequency(depth))} Hz`;
                document.getElementById('depthDisplay').textContent = `Depth: ${depth}%`;
                
                // Update sound bar
                const soundBar = document.getElementById('soundBar');
                if (soundBar) {
                    soundBar.style.transform = `scaleX(${depth / 100})`;
                }
                
                // Play sound if enabled
                if (this.soundEnabled) {
                    this.playDepthSound(depth);
                }

                this.prevSoundDepth = depth;
                
            }
            
        } else {
            // Mouse left canvas
            this.stopCurrentSound();
        }
    }
    
    //Toggle sound on and off 
    toggleSound() {
        this.soundEnabled = !this.soundEnabled;
        const button = document.getElementById('soundToggle');
        
        if (this.soundEnabled) {
            button.innerHTML = '<i class="fas fa-volume-up"></i> Sound: On';
            button.classList.add('btn-primary');
            button.classList.remove('btn-secondary');
            
            // Ensure audio context is ready
            if (!this.audioContext) {
                this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            }
            
            // Resume if suspended
            if (this.audioContext.state === 'suspended') {
                this.audioContext.resume();
            }
            
            console.log('Sound enabled');
        } else {
            button.innerHTML = '<i class="fas fa-volume-mute"></i> Sound: Off';
            button.classList.remove('btn-primary');
            button.classList.add('btn-secondary');
            
            // Stop any playing sound
            this.stopCurrentSound();
            
            console.log('Sound disabled');
        }
    }
    
    //update volume from slider
    updateVolume() {
        const volumeSlider = document.getElementById('volumeControl');
        if (volumeSlider) {
            const volume = parseInt(volumeSlider.value) / 100;
            this.baseVolume = volume * 0.2; // Scale to avoid clipping
        }
    }
    //Change decay time for different sound durations
    setDecayTime(seconds) {
        this.decayTime = Math.max(0.05, Math.min(seconds, 1.0));
    }
    
    //attack time: defined as the time it takes for a sound to rise from a certain threshold (usually -∞ dB) to its maximum amplitude
    //https://www.numberanalytics.com/blog/ultimate-guide-attack-time
    setAttackTime(seconds) {
        this.attackTime = Math.max(0.01, Math.min(seconds, 0.1));
    }

    setupAudioButton() {
    const audioButton = document.getElementById('audioInit');
    if (audioButton) {
        audioButton.addEventListener('click', () => {
            if (window.app && !window.app.audioContext) {
                window.app.audioContext = new (AudioContext || webkitAudioContext)();
                console.log('Audio context initialized');
            }
        });
    }
}

    depthToFrequency(depth) {
        // Map depth (0-100) to frequency (100-2000 Hz)
        return Math.round(100 + (depth * 19));
    }

    //if mouse leaves pixel grid, stop playing sound
    stopSound() {
        if (this.oscillator) {
            this.oscillator.stop();
            this.oscillator = null;
        }
    }

    saveObjectChanges() {
        if (this.editedObjectId === null) return;
        
        const object = this.objects.find(obj => obj.id === this.editedObjectId);
        if (object) {
            object.depth = parseInt(document.getElementById('modalDepth').value);
            object.color = document.getElementById('modalColor').value;
            
            // Update matrix
            for (const pixel of object.pixels) {
                this.matrix[pixel.y][pixel.x] = object.depth;
            }
            
            this.renderMatrix();
            this.updateExportPreview();
        }
        
    }


    randomizeDepths() {
        for (const object of this.objects) {
            object.depth = Math.floor(Math.random() * 100);
            for (const pixel of object.pixels) {
                this.matrix[pixel.y][pixel.x] = object.depth;
            }
        }
        
        this.renderMatrix();
        this.updateExportPreview();
        this.showStatus('Randomized all object depths', 'success');
    }

    clearCanvas() {
        this.objects = [];
        this.matrix = Array(this.gridSize).fill().map(() => Array(this.gridSize).fill(0));
        this.originalImage = null;
        
        document.getElementById('imagePreview').innerHTML = '';
        document.getElementById('uploadArea').style.background = 'rgba(67, 97, 238, 0.05)';
        
        this.renderMatrix();
        document.getElementById('canvasOverlay').classList.remove('hidden');
        this.showStatus('Canvas cleared', 'info');
    }

    exportMatrix() {
        console.log("export matrix reached");
        if (this.objects.length === 0) {
            this.showStatus('No objects to export', 'error');
            return;
        }
        console.log("reached");
        
        const format = document.getElementById('exportFormat').value;
        const depthRange = parseInt(document.getElementById('depthRange').value);
        const includeMetadata = document.getElementById('includeMetadata').checked;
        
        let exportData = '';
        let filename = 'tactile_grid';
        
        // Scale depths to actual millimeters
        const scaledMatrix = this.matrix.map(row => 
            row.map(depth => Math.round((depth / 100) * depthRange))
        );
        
        switch (format) {
            case 'csv':
                console.log()
                exportData = this.exportAsCSV(scaledMatrix, includeMetadata);
                filename += '.csv';
                break;
                
            case 'json':
                exportData = this.exportAsJSON(scaledMatrix, includeMetadata);
                filename += '.json';
                break;
                
            case 'raw':
                exportData = this.exportAsRaw(scaledMatrix);
                filename += '.txt';
                break;
        }
        
        // Create download link
        const blob = new Blob([exportData], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        this.showStatus(`Exported as ${filename}`, 'success');
    }

    exportAsCSV(matrix, includeMetadata) {
        let csv = '';
        
        if (includeMetadata) {
            csv += `# Tactile Grid Export\n`;
            csv += `# Generated: ${new Date().toISOString()}\n`;
            csv += `# Grid Size: ${this.gridSize}x${this.gridSize}\n`;
            csv += `# Objects: ${this.objects.length}\n`;
            csv += `# Depth Range: 0-${document.getElementById('depthRange').value}mm\n\n`;
        }
        
        // First line: width,height
        csv += `${this.gridSize},${this.gridSize}\n`;
        
        // Matrix data
        for (const row of matrix) {
            csv += row.join(',') + '\n';
        }
        
        return csv;
    }

    exportAsJSON(matrix, includeMetadata) {
        const exportObj = {};
        
        if (includeMetadata) {
            exportObj.metadata = {
                generated: new Date().toISOString(),
                gridSize: { width: this.gridSize, height: this.gridSize },
                objectCount: this.objects.length,
                depthRange: `0-${document.getElementById('depthRange').value}mm`
            };
        }
        
        exportObj.matrix = matrix;
        exportObj.objects = this.objects.map(obj => ({
            id: obj.id,
            depth: obj.depth,
            pixelCount: obj.pixels.length,
            color: obj.color
        }));
        
        return JSON.stringify(exportObj, null, 2);
    }

    exportAsRaw(matrix) {
        let raw = `${this.gridSize},${this.gridSize}\n`;
        
        for (const row of matrix) {
            raw += row.join(' ') + '\n';
        }
        
        return raw;
    }

    updateExportPreview() {
        if (this.objects.length === 0) {
            document.getElementById('exportPreview').textContent = '// Process an image to see export preview';
            return;
        }
        
        // Show a preview of the export
        const previewMatrix = this.matrix.slice(0, 5).map(row => row.slice(0, 5));
        let preview = '// Preview of first 5x5 pixels:\n';
        
        for (const row of previewMatrix) {
            preview += row.map(d => d.toString().padStart(3, '0')).join(' ') + '\n';
        }
        
        preview += `\n// Full matrix: ${this.gridSize}x${this.gridSize}`;
        preview += `\n// Objects: ${this.objects.length}`;
        
        document.getElementById('exportPreview').textContent = preview;
    }

    updateGridDisplay() {
        const gridSize = this.gridSize;
        document.getElementById('gridSizeValue').textContent = `${gridSize}×${gridSize}`;
        document.getElementById('gridDimensions').textContent = `${gridSize}×${gridSize}`;
    }

    showStatus(message, type = 'info') {
        const statusElement = document.getElementById('statusMessage');
        statusElement.textContent = message;
        
        // Remove previous status classes
        statusElement.classList.remove('status-info', 'status-success', 'status-error');
        
        // Add new status class
        switch (type) {
            case 'success':
                statusElement.classList.add('status-success');
                break;
            case 'error':
                statusElement.classList.add('status-error');
                break;
            default:
                statusElement.classList.add('status-info');
        }
        
        // Auto-clear after 3 seconds for success messages
        if (type === 'success') {
            setTimeout(() => {
                statusElement.textContent = 'Ready';
                statusElement.classList.remove('status-success');
            }, 3000);
        }
    }
}

// Initialize the app when the page loads
document.addEventListener('DOMContentLoaded', () => {
    console.log("Added window app")
    window.app = new TactileGridApp();
    setupAudioButton();
    
    // Add status classes to CSS
    const style = document.createElement('style');
    style.textContent = `
        .status-info { color: #4361ee; }
        .status-success { color: #4cc9f0; }
        .status-error { color: #e63946; }
    `;
    document.head.appendChild(style);
});



// Global functions for button clicks
function processImage() {
    window.app.processImage();
}

function computeDisparity() {
    window.app.computeDisparity();
}

function randomizeDepths() {
    window.app.randomizeDepths();
}

function clearCanvas() {
    window.app.clearCanvas();
}

function exportMatrix() {
    console.log("export called");
    //ok so there are two html bodies that have the same id, and therefore the right panel button doesn't work but the mid panel does
    window.app.exportMatrix();
}

function toggleSound() {
    window.app.toggleSound();
}

function saveObjectChanges() {
    window.app.saveObjectChanges();
}