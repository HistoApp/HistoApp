/* globals OpenSeadragon, SVG, $, createDictionaryImageViewer, ajax_url */


$(function() {
	if (!$('#markers').length) {
		return;
	}
	// Create markers
	var markers = [
		//{attr: { id: 'marker_circle', refX: 0, refY:0, viewBox: '-6 -6 12 12', markerUnits: 'strokeWidth' }, path: 'M 0, 0  m -5, 0  a 5,5 0 1,0 10,0  a 5,5 0 1,0 -10,0'},
		//{attr: { id: 'marker_square', refX: 0, refY:0, viewBox: '-5 -5 10 10', markerUnits: 'strokeWidth' }, path: 'M 0,0 m -5,-5 L 5,-5 L 5,5 L -5,5 Z'}, 
		{attr: { id: 'marker_arrow', refX: 5, refY:0, viewBox: '-5 -5 10 10', markerUnits: 'strokeWidth', orient: 'auto' }, path: 'M 5 5 L -5 0 L 5 -5 Z' },
		{attr: { id: 'marker_stub', refX: 0, refY:0, viewBox: '-1 -5 2 10', markerUnits: 'strokeWidth' }, path: 'M 0,0 m -1,-5 L 1,-5 L 1,5 L -1,5 Z' }
	];
	var mrkrs = SVG('markers').size(0, 0);
	$.each(markers, function(k, m) {
		mrkrs.marker(5, 5, function(add) {
			add.path(m.path);
		}).attr(m.attr);
	});
	// Show image
	$('#anatomy a, #examples a, #expression a').on('click', function() {
		$(this).closest('.menufix').find('.selected').removeClass('selected');
		$(this).addClass('selected');
	});
	let dictId = 'dictionaryImageViewer';
	let dictionaryViewer = createDictionaryImageViewer(dictId);
	let storedImages = {};
	$(window).on('hashchange', function() {
		let link = !window.location.hash? $('#examples a:first') : $('a[href="'+window.location.hash+'"]:first');
		if (link.length) {
			link.trigger('click');
			let imgId = link.attr('id').replace('img_', '');
			if (storedImages.hasOwnProperty(imgId)) {
				dictionaryViewer.showImage(storedImages[imgId]);
			} else {
				$.get(ajax_url + '&get_img=' + imgId, (response) => {
					storedImages[imgId] = response;
					dictionaryViewer.showImage(response);
				}, 'json');
			}
		}
	}).trigger('hashchange');
});
