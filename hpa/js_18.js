/* globals OpenSeadragon, SVG, $ */
var ajax_url = '';

function createDictionaryImageViewer(id) {
	let vwr;
	let topId = id;
	let osdSelector = '#'+topId+' .osdViewerWrapper';
	let codexSelector = '#'+topId+' .codexViewerWrapper';
	let textSelector = '#'+topId+' .text_div';
	let imgDivSelector = '#'+topId+' .img_div';
	let controlSelector = '#'+topId+' .control_div';
	let annotSelector = '#'+topId+' .annot_div';
	let titleSelector = '#'+topId+' .title';
	let text_url = '';

	let zoomPadd = 40;
	let strokeWidth = 2;

	let sel = document.querySelector(imgDivSelector);
	let osdElemID;
	if (sel) {
		osdElemID = sel.id;
	}
	sel = document.querySelector(codexSelector+ ' .avivatorRoot');
	let codexElemID;
	if (sel) {
		codexElemID = sel.id;
	}
	let dictionary;
	let entry;

	function showImageWrapper(response) {
		if (response.type === 'zarr') {
			$(osdSelector).hide();
			$(codexSelector).show();
			showImageZarr(response);
		} else {
			$(osdSelector).show();
			$(codexSelector).hide();
			showImageOSD(response);
		}
	}

	function showImageZarr(response) {
		// Check if previous viwer exists & reset containers
		var imgDiv = document.getElementById(codexElemID);
		imgDiv.dataset.src = response.url;
		imgDiv.channels = response.metadata.channels;
		updateText('');
		$(textSelector).trigger('updateText');
		if (response && response.controls) {
			$(controlSelector).html(response.controls);
			$(titleSelector).html(response.image_name);
		}
		if (response) {
			$(titleSelector).html(response.image_name);
		}
		if (imgDiv.avivatorLoaded) {
			const event = new CustomEvent('changeImage', {detail: {url: imgDiv.dataset.src, channels: imgDiv.channels}});
			imgDiv.dispatchEvent(event);
		} else {
			window.runAvivator(imgDiv.id, imgDiv.dataset.src, imgDiv.channels);
			imgDiv.avivatorLoaded = true;
		}
		dictionary = response.dictionary;
		entry = response.entry;
	}
	function showImageOSD(response) {
		// Check if previous viwer exists & reset containers
		if (vwr) {
			vwr.destroy();
			vwr = null;
		}
		$(imgDivSelector).html('');
		$(controlSelector).html('');
		$(titleSelector).html('');
		updateText('');
		updateAnnotationList();
		if (response && response.controls) {
			$(controlSelector).html(response.controls);
		}
		if (response) {
			$(titleSelector).html(response.image_name);
		}
		// Check if image is still in processing
		if (response && response.type === 'processing') {
			$(imgDivSelector).html('Image still processing, please try again later.');
			return;
		}
		else if (response && response.type === 'plain_image') {
			$(imgDivSelector).html('<img src="'+response.url+'">');
			return;
		}
		// Create openseadragon
		vwr = OpenSeadragon({
			id: osdElemID,
			showHomeControl: false,
			showZoomControl: true,
			showFullPageControl: true,
			navigatorPosition: 'ABSOLUTE',
			navigatorTop: 35,
			navigatorLeft: 5,
			navigatorHeight: 120,
			navigatorWidth: 120,
			showNavigator: true,
			navigatorSizeRatio: 0.1,
			navigatorMaintainSizeRatio: true,
			maxZoomPixelRatio: 1,
			prefixUrl: "/images_static/osd/",
		});

		dictionary = response.dictionary;
		entry = response.entry;
		if (response && response.type && response.url) {
			vwrOpen(response);
			// Add SVG overlay
			vwr.overlay = vwr.svgOverlay();
			$(vwr.overlay.node()).parent().attr('id', 'SVGoverlay'+topId).addClass('SVGoverlay');
			vwr.drawing = SVG.get('SVGoverlay'+topId);
			vwr.gDrawing = vwr.drawing.select('g').first();
			vwr.activeExample = null;
			// Zoom & Pan handler
			vwr.addHandler('animation', function(e) {
				var vwr = e.eventSource;
				var scale = vwr.gDrawing.transform().scaleX;
				var zoom = vwr.viewport.getZoom()/vwr.viewport.getMaxZoom();
				// Show/hide depending on zoom
				vwr.gDrawing.select('g.annotation').each(function() {
					if (this.attr().zoom > zoom && !$('#'+topId+' .ignore_zoom_dependent_display:checked').length) {
						this.hide();
					} else {
						this.show();
					}
				});
				// Scale annot elements
				vwr.gDrawing.select('[stroke-width]').attr('stroke-width', strokeWidth/scale);
				// Scale and position text
				vwr.gDrawing.select('g.annotation text').each(function() {
					var tb = this.bbox();
					var ta = this.attr();
					var vpSize = getSeadragonPoint(vwr, tb.width, tb.height, true);
					var padX = 0.5*vpSize.y;
					var padY = 0.1*vpSize.y;
					var tx = ta.x;
					var bx = ta.x;
					var ty = ta.y + vpSize.y/1.5 + padY;
					var by = ta.y - padY;
					if (ta['text-anchor']==='start') {
						tx += padX/2;
					}
					else if (ta['text-anchor']==='end') {
						bx -= vpSize.x + padX;
						tx -= padX/2;
					}
					else if (ta['text-anchor']==='middle') {
						bx -= vpSize.x/2 + padX;
					}
					if (ta['type'] === 'arrow' || ta['type'] === 'section') {
						ty -= vpSize.y/2;
						by -= vpSize.y/2;
					}
					// text
					this.attr('transform', 'translate('+tx+', '+ty+') scale('+(1/scale)+')');
					// background
					var txtBox = this.parent().select('.txtBox').first();
					txtBox.attr({'x':bx, 'y':by, 'width':(vpSize.x+2*padX), 'height':(vpSize.y+2*padY)/*, 'rx':(0.2*vpSize.y), 'ry':(0.2*vpSize.y)*/});
				});
			});
			// Use annotation list in full screen mode
			vwr.addHandler('pre-full-page', function(e) {
				if (e.fullPage) {
					var newDiv = $('<div></div>');
					$('.seadragonMeta').each(function() {
						$(this).data('parent', $(this).parent());
						newDiv.append($(this));
					});
					vwr.addControl(newDiv[0], {anchor: OpenSeadragon.ControlAnchor.TOP_LEFT});
					vwr.navigator.element.parentNode.style.width = ($(annotSelector).outerWidth()-4)+'px';
				}
			});
			vwr.addHandler('full-screen', function(e) {
				if (!e.fullScreen) {
					$('.seadragonMeta').each(function() {
						$(this).appendTo($(this).data('parent'));
					});
					vwr.navigator.element.parentNode.style.width = '120px';
					vwr.navigator.element.parentNode.style.width = '120px';
				}
				vwr.raiseEvent('animation');
			});
			// Marking if vwr is in animation (used to wait with channel toggle until animation is finished)
			vwr.addHandler('animation-start', function() {
				vwr.inAnimation = true;
			});
			vwr.addHandler('animation-finish', function() {
				vwr.inAnimation = false;
			});
			// Go to saved zoom and pan on open (used when toggling channel in IF)
			vwr.addHandler('open', function() {
				if (vwr.zoom) {
					vwr.viewport.zoomTo(vwr.zoom, vwr.center, true);
				}
				if (vwr.center) {
					vwr.viewport.panTo(vwr.center, true);
				}
			});
			// Add custom controls to seadragon
			var newControls = $('<div></div>');
			$('#'+topId+' .seadragonControl').each(function() {
				newControls.append($(this));
			});
			vwr.addControl(newControls[0], {anchor: OpenSeadragon.ControlAnchor.ABSOLUTE});
		}
		$('#'+topId+" div[title='Zoom in']").css({'cursor':'pointer'});
		$('#'+topId+" div[title='Zoom out']").css({'cursor':'pointer'});
		$('#'+topId+" div[title='Toggle full page']").css({'cursor':'pointer'});
		if (response && response.annotations) {
			$.each(response.annotations.annotations, function(k, annotation) {
				vwr.gDrawing.svg(annotation);
			});
			vwr.gDrawing.select('g.active').removeClass('active');
			updateAnnotationList();
			vwr.raiseEvent('animation');

		}
	}

	function goToAnnotation(annotation) {
		var ra, webPoint;
		var aa = annotation.attr();
		vwr.viewport.panTo(new OpenSeadragon.Point(aa.x, aa.y), false);
		var zoom = aa.zoom*vwr.viewport.getMaxZoom();
		if (aa.type === 'rect') {
			ra = annotation.select('rect').first().attr();
			webPoint = getSeadragonPoint(vwr, ra.width, ra.height, true, true);
			zoom = Math.min((vwr.viewport.containerSize.x-zoomPadd) / webPoint.x, (vwr.viewport.containerSize.y-zoomPadd) / webPoint.y);
			zoom = vwr.viewport.imageToViewportZoom(zoom);
		}
		else if (aa.type === 'circle') {
			ra = annotation.select('circle').first().attr();
			webPoint = getSeadragonPoint(vwr, 2*ra.r, 0, true, true);
			zoom = Math.min((vwr.viewport.containerSize.x-zoomPadd) / webPoint.x, (vwr.viewport.containerSize.y-zoomPadd) / webPoint.x);
			zoom = vwr.viewport.imageToViewportZoom(zoom);
		}
		else if (aa.type === 'ellipse') {
			ra = annotation.select('ellipse').first().attr();
			webPoint = getSeadragonPoint(vwr, 2*ra.rx, 2*ra.ry, true, true);
			zoom = Math.min((vwr.viewport.containerSize.x-zoomPadd) / webPoint.x, (vwr.viewport.containerSize.y-zoomPadd) / webPoint.y);
			zoom = vwr.viewport.imageToViewportZoom(zoom);
		}
		vwr.viewport.zoomTo(Math.min(zoom, vwr.viewport.getMaxZoom()));
	}

	function updateAnnotationList() {
		var annot_div = $(annotSelector).html('');
		if (vwr) {
			$(vwr.gDrawing.node).find('>g.example').each(function(k, example) {
				listAnnotation(annot_div, $(example));
			});
			if (!vwr.activeExample) {
				setTimeout(function() {
					annot_div.find('a[href="#goto"]:first').trigger('click');
				}, 250);
			}
		}
	}
	function listAnnotation(parent_div, g) {
		var txt = g.find('>text').html();
		var id = g.attr('id');
		var eyeClass = (g.hasClass('hidden') || g.parents('.hidden').length || (!g.hasClass('example') && g.parent().hasClass('dic_hidden')))? 'fa-eye-slash' : 'fa-eye';
		var newDiv = $('<div></div>').attr({'name':'#'+id}).addClass(g.hasClass('annotation')?'annotation':'example').appendTo(parent_div);
		if (vwr.activeExample && vwr.activeExample.attr('id') === id) {
			newDiv.addClass('active');
		}
		$('<a></a>').attr({'href':'#toggle', 'class':'fa '+eyeClass, 'title':'Toggle display'}).appendTo(newDiv)/*.trigger('click')*/;
		$('<a></a>').attr({'href':'#goto', 'class':'label'}).html(txt?txt:'<i>region</i>').appendTo(newDiv);
		if (g.hasClass('example')) {
			parent_div = newDiv;
		}
		// List all sub examples and annotations
		g.find('>g.annotation, >g.example').each(function(k, annotation) {
			listAnnotation(parent_div, $(annotation));
		});
	}
	function annotationListAction(elem) {
		var annotation = vwr.gDrawing.select($(elem).closest('div').attr('name')).first();
		let elemHref = $(elem).attr('href');
		//activateExample(vwr);
		if (elemHref === '#goto') {
			vwr.activeExample = vwr.gDrawing.select($(elem).closest('div.example').attr('name')).first();
			activateExample();
			goToAnnotation(annotation);
			var name = encodeURIComponent(vwr.activeExample.select('text').first().text());
			var markdown_name = encodeURIComponent(getMarkdownName(vwr.activeExample.attr('id')));
			var name2 = encodeURIComponent(annotation.select('text').first().text());
			var markdown_name2 = (annotation.attr('id') === vwr.activeExample.attr('id'))? '' : encodeURIComponent(getMarkdownName(annotation.attr('id')));
			updateText(ajax_url+'&name='+name+'&markdown_name='+markdown_name+'&name2='+name2+'&markdown_name2='+markdown_name2);
			updateAnnotationList();
		}
		else if (elemHref === '#toggle') {
			annotation.toggleClass('hidden');
			toggleAnnotation(annotation, annotation.hasClass("hidden"));
			updateAnnotationList();
		}
		else if (elemHref === '#edit') {
			var txt = annotation.select('text').first();
			var newTxt = prompt("Please enter annotation description", txt.text());
			if (typeof newTxt === 'string') {
				txt.plain(newTxt);
				saveAnnotations();
				vwr.raiseEvent('animation');
			}
		}
		else if (elemHref === '#markdown') {
			let markdownName = getMarkdownName($(elem).closest('div').attr('name').replace('#', ''));
			window.open('markdown.php?markdown_name='+markdownName, 'editMarkdown', 'width=1000,height=700,resizable=1,scrollbars=1');
		}
		else if (elemHref === '#moveUp') {
			annotation.backward();
			saveAnnotations();
		}
		else if (elemHref === '#delete') {
			if (confirm('Delete annotation?')) {
				annotation.remove();
				saveAnnotations();
			}
		}
		return false;
	}

	function toggleAnnotation(annotation, hide) {
		annotation.select("g.annotation, g.example").each(function(k, elems) {
			var elem = elems[k];
			if (hide) {
				elem.addClass("hidden");
			} else {
				elem.removeClass("hidden");
			}
		});
		if (!hide) {
			annotation.parents("g.example, g.annotation").forEach(function (elem) {
				elem.removeClass("hidden");
			});
		}
	}
	function updateText(url) {
		text_url = url;
		if (text_url) {
			$(textSelector).load(text_url);
		} else {
			$(textSelector).html('');
		}
	}
	function activateExample() {
		if (vwr.activeExample.hasClass('active')) {
			return;
		}
		vwr.gDrawing.select('g.example').removeClass('active').addClass('hidden');
		$(vwr.activeExample.node).addClass('active').removeClass('hidden').removeClass('dic_hidden');
		$(vwr.activeExample.node).parents('g.example').removeClass('hidden').addClass('dic_hidden');
		$(vwr.activeExample.node).find('g.example').removeClass('hidden').removeClass('dic_hidden');
		if ($(vwr.activeExample.node).attr('channels')) {
			var channels = $(vwr.activeExample.node).attr('channels').split('_');
			$('#'+topId+' .channel_form button').addClass('channel_inactive');
			for (var i=0; i<channels.length; i++) {
				if (i < channels.length-1) {
					$('#'+topId+' .channel_form button[name="'+channels[i]+'"]').removeClass('channel_inactive');
				}
				else {
					$('#'+topId+' .channel_form button[name="'+channels[i]+'"]').trigger('click');
				}
			}
		}
		//$('#annot_div div.example').removeClass('active');
		//$('#annot_div div.example[name="#'+vwr.activeExample.attr('id')+'"').addClass('active').find('>.fa-eye-slash').removeClass('fa-eye-slash').addClass('fa-eye');
	}

	function setHomePosition() {
		if (!vwr.activeExample) {
			alert('No active example, please create or select one.');
			return false;
		}
		var center = vwr.viewport.getCenter(true);
		var viewportBounds = vwr.viewport.getBounds(true);
		var imagePoint1 = vwr.viewport.viewportToImageCoordinates(new OpenSeadragon.Point(viewportBounds.x, viewportBounds.y));
		var imagePoint2 = vwr.viewport.viewportToImageCoordinates(new OpenSeadragon.Point(viewportBounds.x+viewportBounds.width, viewportBounds.y+viewportBounds.height));
		var data = {
			'zoom': vwr.viewport.getZoom()/vwr.viewport.getMaxZoom(),
			'x': center.x,
			'y': center.y,
			'crop_x1': Math.round(imagePoint1.x),
			'crop_y1': Math.round(imagePoint1.y),
			'crop_x2': Math.round(imagePoint2.x),
			'crop_y2': Math.round(imagePoint2.y),
			'channels': getDictionaryChannels()
		};
		vwr.activeExample.attr(data);

		saveAnnotations();
		return false;
	}


	var saveRequest = null;
	function saveAnnotations() {
		var data = {
			'save_image_id': $(controlSelector+' .image_id').val(),
			'image_name': $(controlSelector+' input.image_name').val(),
			'description': $(controlSelector+' input.description').val(),
			'data': {}
		};
		if (vwr) {
			data.data.annotations = [];
			vwr.gDrawing.each(function() {
				data.data.annotations.push(this.svg());
			});
		}
		if (saveRequest) {
			saveRequest.abort();
		}
		saveRequest = $.ajax({
			type: "POST",
			url: ajax_url,
			data: data,
			dataType: 'json',
			success: function(data) {
				updateAnnotationList();
				// FIXME: For the editor
				$('#table_div tr.selected td.annotations').html(data.thumbnail_blob + $(vwr.gDrawing.node).find('g.annotation').length);
			}
		});
	}
	function getViewer() {
		return vwr;
	}

	function vwrOpen(response) {
		// Wait for ongoning animation before switching images
		if (vwr.inAnimation) {
			setTimeout(function() {
				vwrOpen(response);
			}, 100);
			return;
		}
		vwr.center = vwr.viewport.getCenter(true);
		vwr.zoom = vwr.viewport.getZoom();
		if (response.type === 'dzi') {
			vwr.open(response.url);
		}
		else {
			vwr.open({type:response.type, url:response.url});
		}
	}

	function getDictionaryChannels() {
		var channels = [];
		let channelForm = document.querySelector('#'+topId+' .channel_form');
		$.each(['blue', 'red', 'green', 'yellow'], function(k, channel) {
			if (channelForm.querySelector('button[name='+channel+']:not(.channel_inactive)')) {
				channels.push(channel);
			}
		});
		return channels.join('_');
	}

	function getSeadragonPoint(vwr, x, y, relativeZero, toImg) {
		var fromPoint = new OpenSeadragon.Point(x*1, y*1);
		var toPoint = toImg? vwr.viewport.viewportToImageCoordinates(fromPoint) : vwr.viewport.pointFromPixel(fromPoint);
		if (relativeZero) {
			var zeroPoint = getSeadragonPoint(vwr, 0, 0, false, toImg);
			toPoint.x -= zeroPoint.x;
			toPoint.y -= zeroPoint.y;
		}
		return toPoint;
	}

	function getMarkdownName(id) {
		return '/learn/dictionary/'+dictionary+'/'+entry+'/'+$(controlSelector+' .image_id').val()+'/'+id;
	}

	// Annotation list actions
	$(annotSelector).on('click', 'a', (e) => annotationListAction(e.currentTarget));
	// Click on annotation in image
	$(imgDivSelector).on('click', 'g.annotation text', function() {
		var id = $(this).closest('g.annotation').attr('id');
		$('#'+topId+' div[name="#'+id+'"] a.label').trigger('click');
	});
	// Toggle channels
	$('#'+topId).on('click', '.channel_form button', function() {
		$(this).toggleClass('channel_inactive');
		$.get(ajax_url+'&get_img='+$(controlSelector+' .image_id').val()+'&channels='+getDictionaryChannels(), function(response) {
			vwrOpen(response);
		}, 'json');
		return false;
	});

	return {
		showImage: showImageWrapper,
		getViewer: getViewer,
		vwrOpen: vwrOpen,
		getDictionaryChannels: getDictionaryChannels,
		annotationListAction: annotationListAction
	};
}
