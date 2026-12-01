/* globals OpenSeadragon */
function openImage(viewer, index) {
	viewer.clearOverlays();
	viewer.goToPage(eval(index));
	$('#'+viewer.id).closest('.multiplexImages').toggleChannel();
	$('.'+viewer.id+'_mxa').addClass('hidden');
	$('.'+viewer.id+'_mxa_'+index).toggleClass('hidden');
}

function openPoi(pois, image_file_num, poi_num, viewer) {
	if (image_file_num && poi_num) {
		var poi = pois[image_file_num][poi_num];
		// circle and rectangle x,y are in top-left
		if (viewer.currentPage()==image_file_num) {
			// same page, only move
			move_to_region(poi.x, poi.y, poi.width, poi.height, viewer, poi.zoom, poi.rotation);
		} else {
			// other page, open and move
			viewer.addOnceHandler('open', function temp_move_to_poi() {
				move_to_region(poi.x, poi.y, poi.width, poi.height, viewer, poi.zoom, poi.rotation);
			}, 'temp_move_to_poi');
			openImage(viewer, image_file_num);
		}
	}
}

function move_to_region(x, y, box_width, box_height, viewer, zoom, rotation, padding) {
	if (!rotation) {
		rotation = 0;
	}
	if (!padding) {
		padding = 50;
	}
	var rad_rotation = (rotation-45) * Math.PI/180;
	var hyp = Math.sqrt(Math.pow(box_width, 2) + Math.pow(box_height, 2));
	var sign_x = local_sign(Math.cos(rad_rotation));
	var sign_y = local_sign(Math.sin(rad_rotation));
	if (sign_x == 0) {
		sign_x = 1;
	}
	if (sign_y == 0) {
		sign_y = 1;
	}

	var center_x;
	var center_y;
	if (sign_x>0 && sign_y>0) {
		center_x = x + Math.round(hyp/2 * Math.abs(Math.cos(rad_rotation)));
		center_y = y - Math.round(hyp/2 * Math.abs(Math.sin(rad_rotation)));
	} else if (sign_x<0 && sign_y>0) {
		center_x = x - Math.round(hyp/2 * Math.abs(Math.cos(rad_rotation)));
		center_y = y - Math.round(hyp/2 * Math.abs(Math.sin(rad_rotation)));
	} else if (sign_x>0 && sign_y<0) {
		center_x = x + Math.round(hyp/2 * Math.abs(Math.cos(rad_rotation)));
		center_y = y + Math.round(hyp/2 * Math.abs(Math.sin(rad_rotation)));
	} else if (sign_x<0 && sign_y<0) {
		center_x = x - Math.round(hyp/2 * Math.abs(Math.cos(rad_rotation)));
		center_y = y + Math.round(hyp/2 * Math.abs(Math.sin(rad_rotation)));
	}

	if (!zoom) {
		// zoom to fit box in viewport
		zoom = Math.min(20, viewer.viewport.imageToViewportZoom((viewer.viewport.containerSize.x-padding)/box_width), viewer.viewport.imageToViewportZoom((viewer.viewport.containerSize.y-padding)/box_height));
	} else {
		// zoom 50% more for selected images
		zoom = zoom * 1.5;
	}
	viewer.viewport.panTo(viewer.viewport.imageToViewportCoordinates(center_x, center_y), false);
	viewer.viewport.zoomTo(zoom, true);
	viewer.viewport.setRotation(rotation);
	viewer.viewport.applyConstraints();
}

function addRoi(index, roi, viewer) {
	// circle and rectangle x,y are in top-left
	var top_left_x = roi.x;
	var top_left_y = roi.y;

	var roi_wrapper = document.createElement("div");
	roi_wrapper.id = "roi-overlay-"+index;
	roi_wrapper.className = "roiwrapper";

	var roi_div = document.createElement("div");
	roi_div.className = "roi" + roi.shape + " fadein";
	roi_div.id = "roi_"+roi.mb_annotation_id;
	roi_div.title = roi.tooltip;

	new OpenSeadragon.MouseTracker({
		element: roi_div,
		clickDistThreshold: 5,
		clickHandler: function(event) {
			if (event.quick) {
				move_to_region(top_left_x, top_left_y, roi.width, roi.height, viewer);
			}
		}
	});
	var roi_text = document.createElement("div");
	roi_text.className = "roitext fadein";
	roi_text.innerHTML = roi.name;
	roi_text.onmouseover = roi_div.onmouseover;
	roi_text.onmouseout = roi_div.onmouseout;
	roi_text.onclick = roi_div.onclick;

	roi_wrapper.appendChild(roi_div);
	roi_wrapper.appendChild(roi_text);

	var roi_coord = viewer.viewport.imageToViewportRectangle(top_left_x, top_left_y, roi.width, roi.height);
	viewer.addOverlay(roi_wrapper, roi_coord, OpenSeadragon.OverlayPlacement.TOP_LEFT);
	roi_wrapper = null;
}

function addSelection(index, selection, viewer) {
	// rectangle x,y are in top-left
	var top_left_x = selection.x;
	var top_left_y = selection.y;

	var overlay = document.createElement("div");
	overlay.id = "overlay-"+index;

	var selection_wrapper = document.createElement("div");
	selection_wrapper.id = "selection-overlay-"+index;
	selection_wrapper.className = "selectionwrapper";
	$(selection_wrapper).css({
		"width": "100%",
		"height": "100%",
		"transform-origin": "top left",
		"transform": "rotate(-"+selection.rotation+"deg)"
	});

	var selection_div = document.createElement("div");
	selection_div.className = "selection" + selection.shape + " fadein";
	selection_div.title = selection.tooltip;

	new OpenSeadragon.MouseTracker({
		element: selection_div,
		clickDistThreshold: 5,
		clickHandler: function(event) {
			if (event.quick) {
				move_to_region(top_left_x, top_left_y, selection.width, selection.height, viewer, selection.zoom, selection.rotation);
			}
		}
	});

	var selection_text = document.createElement("div");
	selection_text.className = "selectiontext fadein_selectiontext";
	selection_text.innerHTML = selection.tooltip;
	selection_text.onclick = selection_div.onclick;

	overlay.appendChild(selection_wrapper);
	selection_wrapper.appendChild(selection_div);
	selection_wrapper.appendChild(selection_text);

	var selection_coord = viewer.viewport.imageToViewportRectangle(top_left_x, top_left_y, selection.width, selection.height);
	viewer.addOverlay(overlay, selection_coord, OpenSeadragon.OverlayPlacement.TOP_LEFT);
	selection_wrapper = null;
	overlay = null;
}

// eslint-disable-next-line no-unused-vars
function createViewer(object_id, dzis, rois, selections, pixelpermeter, current_image_num, show_full_page) {
	var filenames = [];
	let isSimple = false;
	$.each(dzis, function(image_file_num, dzi) {
		filenames.push(dzi.filename);
		if (dzi.filename.endsWith('.jpg')) {
			isSimple = true;
		}
	});
	if (typeof show_full_page === 'undefined') {
		show_full_page = true;
	}
	var options = {
		id: "stack_image_"+object_id,
		prefixUrl: "/images_static/osd/",
		sequenceMode: true,
		initialPage: current_image_num,
		defaultZoomLevel: 0,
		preserveViewport: false,
		preserveOverlays: false,
		// maxZoomLevel: 20,
		minZoomLevel: 0,
		showHomeControl: false,
		showNavigator: true,
		showFullPageControl: show_full_page,
		navigatorSizeRatio: 0.17,
		navigatorMaintainSizeRatio: true,
		gestureSettingsMouse: { dblClickToZoom: true, clickToZoom: false },
		drawer: 'canvas', // OSD 5+: 2D canvas so the current view can be exported (ignored by older versions)
		nextButton: "next_button",
		previousButton: "prev_button",
		debugMode: false
	};
	if (isSimple) {
		var t = [];
		$.each(dzis, function(image_file_num, dzi) {
			t.push({type: 'image', url: dzi.filename});
		});
		options.tileSources = t;
	} else {
		options.tileSources = filenames;
		// Load tiles with CORS so the canvas isn't tainted and the current view can be exported
		options.crossOriginPolicy = 'Anonymous';
	}
	var viewer = OpenSeadragon(options);
	// Full page toggle first: [full page] [+][-] [JPG]
	var navGroup = (viewer.buttonGroup || viewer.buttons || {}).element;
	if (navGroup && viewer.fullPageButton) {
		navGroup.insertBefore(viewer.fullPageButton.element, navGroup.firstChild);
		$(viewer.fullPageButton.element).addClass('stack_fullpage_button');
	}
	if (!isSimple) {
		// Deep zoom (.dzi) images: no single file to download, so offer the current view
		addViewDownloadButton(viewer, dzis);
	}

	viewer.scalebar({
		type: OpenSeadragon.ScalebarType.MAP,
		location: OpenSeadragon.ScalebarLocation.BOTTOM_LEFT,
		minWidth: '50px',
		pixelsPerMeter: pixelpermeter,
		xOffset: 5,
		yOffset: 10,
		stayInsideImage: false,
		barThickness: 1,
		fontSize: '9px',
		color: "rgba(255, 255, 255, 0.8)",
		fontColor: "rgba(255, 255, 255, 0.8)"
	});

	viewer.addHandler('open', function () {
		$.each(selections[viewer.currentPage()], function(index, selection) {
			addSelection(index, selection, viewer);
		});
		if (rois[viewer.currentPage()]) {
			$.each(rois[viewer.currentPage()], function(index, roi) {
				addRoi(index, roi, viewer);
			});
		}

		var section_nav_div = $("#sectionnav_container_"+object_id);
		if (section_nav_div.css('visibility') !== 'visible') {
			viewer.addControl(section_nav_div[0], {anchor: OpenSeadragon.ControlAnchor.BOTTOM_RIGHT});
			$("#sectionnav_container_"+object_id+" .sectionnav_links").on("click", function () {
				openImage(viewer, $(this).attr("name"));
			});
			section_nav_div.css({'visibility': 'visible'});
		}
		$("#sectionnav_container_"+object_id+" .sectionnav_links").removeClass('selected');
		$("#sectionnav_container_"+object_id+" .sectionnav_links[name="+viewer.currentPage()+"]").addClass('selected');
		$("#stack_image_"+object_id+" .selectiontext").addClass('hidden-stack');

		$("div[title='Zoom in']").css({'cursor': 'pointer'});
		$("div[title='Zoom out']").css({'cursor': 'pointer'});
		$("div[title='Toggle full page']").css({'cursor': 'pointer'});
	});

	viewer.addHandler('animation-finish', function() {
		$("#stack_image_"+object_id+" .selectiontext").each(function () {
			if ($(this).width()>130) {
				$(this).removeClass('hidden-stack');
				$(this).removeClass('fadeout');
				$(this).addClass('fadein_selectiontext');
			} else {
				$(this).removeClass('fadein_selectiontext');
				$(this).addClass('hidden-stack');
				$(this).addClass('fadeout');
			}
		});
	});
	viewer.addHandler('animation-start', function() {
		$("#stack_image_"+object_id+" .selectiontext").addClass('hidden-stack');
	});
	viewer.addHandler('canvas-exit', function() {
		$("#stack_image_"+object_id+" .selectiontext").removeClass('fadeout');
		$("#stack_image_"+object_id+" .selectiontext").addClass('fadein_selectiontext');
	});
	viewer.addHandler('canvas-enter', function() {
		$("#stack_image_"+object_id+" .selectiontext").removeClass('fadein_selectiontext');
		$("#stack_image_"+object_id+" .selectiontext").addClass('fadeout');
	});

	viewer.addHandler('full-screen', function() {
		$('.ui-tooltip').remove();
	});

	return viewer;
}

function addViewDownloadButton(viewer, dzis) {
	var group = (viewer.buttonGroup || viewer.buttons || {}).element;
	if (!group) return;
	// Use the shared icon from image.js if loaded, otherwise the same SVG inline
	var icon = (typeof DL_ICON_SVG !== 'undefined') ? DL_ICON_SVG :
		'<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square" stroke-linejoin="miter"><path d="M12 2v13M5.5 9l6.5 6.5L18.5 9M3 21.5h18"/></svg>';
	var $btn = $('<button type="button" class="dl_button stack_dl_button" title="Download the current view (JPG)">' + icon + '<span>JPG</span></button>')
		.on('click', function(e) {
			e.stopPropagation();
			downloadViewerView(viewer, dzis);
		});
	// Directly after the zoom out button, so hidden OSD buttons in the group can't add a gap
	if (viewer.zoomOutButton) {
		$(viewer.zoomOutButton.element).after($btn);
	} else {
		$btn.appendTo(group);
	}
	// Only show it in full page mode
	$btn.addClass('stack_dl_hidden');
	viewer.addHandler('full-page', function(e) {
		$btn.toggleClass('stack_dl_hidden', !e.fullPage);
	});
}

// Save what the viewer currently shows (zoom, pan, rotation) as a JPG
function downloadViewerView(viewer, dzis) {
	var src = viewer.drawer && viewer.drawer.canvas;
	if (!src || !src.width || !src.getContext) return;
	var out = document.createElement('canvas');
	out.width = src.width;
	out.height = src.height;
	var ctx = out.getContext('2d');
	// JPG has no transparency: fill empty areas with the viewer background (white if none)
	var bg = window.getComputedStyle(viewer.element).backgroundColor;
	ctx.fillStyle = (!bg || bg === 'transparent' || bg === 'rgba(0, 0, 0, 0)') ? '#fff' : bg;
	ctx.fillRect(0, 0, out.width, out.height);
	ctx.drawImage(src, 0, 0);
	var dzi = dzis[viewer.currentPage()] || {};
	var filename = (dzi.filename || 'image').split('?')[0].split('/').pop().replace(/\.[^.]+$/, '') + '_view.jpg';
	if (typeof ga_event === 'function') ga_event('image_download', {'element': filename});
	try {
		out.toBlob(function(blob) {
			if (!blob) return;
			var a = document.createElement('a');
			a.href = URL.createObjectURL(blob);
			a.download = filename;
			document.body.appendChild(a);
			a.click();
			a.remove();
			setTimeout(function() { URL.revokeObjectURL(a.href); }, 2000);
		}, 'image/jpeg', 0.92);
	} catch (err) {
		// Canvas is tainted: tiles came from another host without CORS
		alert('Sorry, this view could not be exported.');
	}
}

function local_sign(number) {
	// IE does not support Math.sign
	if (number) {
		return number?number<0?-1:1:0;
	}
	return 0;
}

$(function() {
	$('.selection_link').on("click", function(e, cnt) {
		if (!cnt) {
			cnt = 1;
		}
		var $lnk = $(this);
		var $viewer = $($lnk.attr('viewer'));
		$([document.documentElement, document.body]).animate({
			scrollTop: $viewer.parent().offset().top - 190
		}, 100);
		if (cnt < 10 && !$viewer.data('selections')) {
			setTimeout(function() {
				$lnk.trigger("click", cnt+1);
			}, 500);
			return;
		}
		openPoi($viewer.data('selections'), $lnk.attr('name'), $lnk.attr('id'), $viewer.data('viewer'));
	});
	$('.roi_link').on("click", function() {
		var $viewer = $($(this).attr('viewer'));
		if ($viewer.data('rois')) openPoi($viewer.data('rois'), $(this).attr('name'), $(this).attr('id'), $viewer.data('viewer'));
	});
});
