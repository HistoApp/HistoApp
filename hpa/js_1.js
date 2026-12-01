/* globals Cookies, ga, $ */
$(function() {
	var h_footer = $('.page_footer').height();	
	// Menu scroll fix - save original data
	$('.menufix').each(function() {
		$(this).data('original_css', {'top':$(this).css('top'), 'left':$(this).css('left'), 'position':$(this).css('position')});
		$(this).data('original_top', $(this).offset().top);
		$(this).data('scrl_offset', 0);
	});
	
	$(window).on("resize", function(e) {
		scroll_legend(e);
	}).trigger("resize");
	$(document).on("scroll", function(e) {
		scroll_legend(e);
	});
	function scroll_legend(e) {
		$('.menufix').each(function() {
			// dont fix anything if menu is longer than space available on page
			if ($(this).height() + $(this).data('original_top') > window.innerHeight) {
				$(this).css($(this).data('original_css'));
				return;
			}
			var lft, tp;
			if ($(this).hasClass('menu')) {	// gene pages
				lft = $(this).parent().offset().left;
				var nav_height = $('.atlas_nav.show_small').length? $('.atlas_nav.show_small').height() : 0;
				var atlas_header = $('.atlas_header');
				tp = tp = $('.page_header').height() + nav_height + Math.max((atlas_header.length ? atlas_header.offset().top : 0) - $(window).scrollTop(), 0) + 31;
			}
			else if ($(this).hasClass('blog_legend')) {	// news pages
				lft = $(this).parent().offset().left - 15;
				tp = $('.page_header ').height() - 0;
			}
			else {	// about pages
				lft = $(this).parent().offset().left - $(this).width() - 19;
				tp = $('.page_header ').height() + 40;
			}
			// Move menu up if it covers the footer
			if ($(this).height() + tp > $('.page_footer').offset().top  - $(window).scrollTop()) {
				tp = $('.page_footer').offset().top - $(window).scrollTop() - $(this).height() - 10;
			}
			$(this).css({'position':'fixed', 'left':lft, 'top':tp});
		});
	}

	// Activate jQuery tooltip function for title tags ##
	initUITooltip();

	// Activate colorbox links
	$(window).on('hashchange', function(e) {
		if (e.originalEvent && e.originalEvent.oldURL.indexOf('#cbox') !== -1) {
			$.colorbox.close();
		}
	});
	$(document).on("cbox_open", function() {
		window.location.hash = '#cbox';
	});
	$(document).on("cbox_closed", function() {
		if (window.location.hash === '#cbox') {
			window.history.back();
		}
	});
	$(document).on("cbox_complete", function() {
		if ($("#cboxTitle").height() > 22) {
			// Adjust for long texts
			$("#cboxTitle").hide();
			$("#cboxLoadedContent").prepend($("#cboxTitle").html()).css({'background-color':'#fff'}).find('.cboxPhoto').css({'border':'1px solid #000', 'width':'99%', 'height':'auto'});
			$.colorbox.resize();
		}
		var $video = $(this).find('video');
		if ($video.length) {
			$video[0].play();
		}
	});
	$(document).on('click', '.colorbox', function() {
		var options = {
			opacity: 0.9,
			open: true,
			title: $(this).attr('text'),
			href: $(this).attr('href'),
		};
		if ($(this).attr('data-cbox')) {
			options = {...options, ...JSON.parse($(this).attr('data-cbox'))};
		}
		if ($(this).attr('data-callbackFunction')) {
			const that = this;
			let [callbackFunctionName, eventName] = $(this).attr('data-callbackFunction').split(':');
			options[eventName] = function() {
				window[callbackFunctionName](that);
			};
		}
		if ($(this).attr('data-cboxWidth')) {
			options.width = $(this).attr('data-cboxWidth');
		}
		if ($(this).attr('data-cboxHeight')) {
			options.height = $(this).attr('data-cboxHeight');
		}
		if ($(this).attr('data-cboxMaxWidth')) {
			options.maxWidth = $(this).attr('data-cboxMaxWidth');
		}
		if ($(this).attr('data-cboxMaxHeight')) {
			options.maxHeight = $(this).attr('data-cboxMaxHeight');
		}
		if ($(this).attr('data-cboxInnerWidth')) {
			options.innerWidth = $(this).attr('data-cboxInnerWidth');
		}
		if ($(this).attr('data-cboxInnerHeight')) {
			options.innerHeight = $(this).attr('data-cboxInnerHeight');
		}
		if ($(this).attr('data-cboxScalePhotos')) {
			options.scalePhotos = true;
			options.photo = true;
		}
		if ($(this).attr('data-cboxInline') || $(this).attr('href').indexOf('#')===0) {
			options.inline = true;
		} else if ($(this).attr('data-cboxIframe')) {
			options.iframe = true;
		} else if ($(this).attr('data-cboxPhoto')) {
			options.photo = true;
		}
		$.colorbox(options);
		return false;
	});
	
	// Show hide
	$('a.show_hide').on("click", function() {
		$('tr.'+$(this).attr('href').replace('#', '')).toggle();
		$(this).toggleClass('hide');
		return false;
	}).filter(':first').trigger("click");
	// Init tabs
	$('div.tabs span.tab div span').on("click", function() {
		var $th = $(this).closest('th');
		var $tab = $(this).closest('span.tab');
		$th.find('span.tab.selected').removeClass('selected');
		$tab.addClass('selected');
		$th.find('.tab_content').addClass('hidden');
		var tab_content = $th.find("#"+$tab.attr('name'));
		tab_content.removeClass('hidden');
		var tabs = $(this).closest('div.tabs');
		if (tabs.data('switchFunc') && typeof window[tabs.data('switchFunc')] != "undefined") {
			window[tabs.data('switchFunc')](this, tab_content.get(0));
		}
	});
	$('div.tabs').each(function() {
		var t = $(this).find('.tab.selected div span');
		if (!t.length) {
			t = $(this).find('span.tab:first-child div span');
		}
		t.trigger("click");
	});
	$('a.tab_scroll_left, a.tab_scroll_right').on("mousedown", function() {
		var $tabs = $(this).closest('table').find('div.tabs');
		var delta = $(this).hasClass('tab_scroll_left')? -150 : 150;
		var scrl = function() {
			var pos = $tabs.scrollLeft() + delta;
			$tabs.stop().animate({scrollLeft:pos}, 300);
    };
		scrl();
		$(this).data('scrl', setInterval(scrl, 300));
		return false;
	}).on("mouseup", function() {
		clearInterval($(this).data('scrl'));
		return false;
	}).on("click", function() {return false;});
	
	/* load alt movie if youtube blocked */
	$(window).on("load", function () {
		$('.youtubevideo').each(function() {
			var image = new Image();
			var video = $(this);
			image.onerror = function(){
				video.attr('src', video.attr('alt'));
			};
			image.src = "https://youtube.com/favicon.ico?_=" + Date.now();
		});
	});
	
	// Tissue menu for atlas pages
	$("div#sidemenu .tissue_menu_opener").on("click", function(e) {
		var menu = $($(this).attr('href')+".tissue_menu");
		if (menu.is(":visible")) menu.hide();
		else menu.show();
		e.preventDefault();
		return false;
	});
	$(document).on("keyup", function(e) {
		// esc
		if (e.keyCode === 27) {
			$(".tissue_menu").hide();
		}
	});
	$(document).on("mouseup", function(e) {
		var container = $(".tissue_menu"); // clicks inside an open tissue menu should not close it
		var openlink = $("div#sidemenu .tissue_menu_opener");
		if (!(container.has(e.target).length || container.is(e.target)) && !(openlink.has(e.target).length || openlink.is(e.target))) {
			$(".tissue_menu").hide();
		}
	});

	// ######################
	// Old header_menu.js
	// ######################
	// Menu
	$("div.dropdown > a").on("click", function(e) {
		if ($(this).parent().hasClass("display")) {
			closeMenu();
		}
		else {
			closeMenu();
			$(this).parent().addClass("display");
		}
		return false;
	});
	//Hide menu on esc
	$(document).on("keyup", function(e) {
		// esc
		if (e.keyCode === 27) closeMenu();
	});
	//Hide menu on click outside of element
	$(document).on("mouseup", function(e) {
		var container = $("div.dropdown ul.nav");
		var about = $("div.dropdown a");
		if (!(container.has(e.target).length || container.is(e.target)) && !(about.has(e.target).length || about.is(e.target))) closeMenu();
	});
	function closeMenu() {
		$('div.dropdown').removeClass("display");
	}

	var crumbs = [];
	if ($(".nav li span.active").length>0) { // About pages
		var active_section = $(".nav li span.active").closest('div');
		if (active_section.length) {
			var txt = active_section.find('li.nav-cat').html();
			if (!txt) {
				txt = active_section.find('a:first').text();
			}
			crumbs.push($('<span>').append(txt));
		}
		crumbs.push($('<span>').append($(".nav li span.active a").clone().html( $(".nav li span.active a").html().trim() ) ));
	}

	$(".crumb").each(function() {
		crumbs.push( $('<span>').append($(this).clone().attr('style','').removeClass().html( $(this).html().toUpperCase().trim())) );
	});

	for (i=1; i<=6;i++) {
		if ($(".crumb_"+i).length>0) {
			//Trim, to uppercase, drop style attribute
			crumbs[i-1] = $('<span>').append( $('.crumb_'+i).clone().attr('style','').removeClass().html( $('.crumb_'+i).html().toUpperCase().trim()));
		}
	}

	//Build breadcrumb
	for (var i = 0; i < crumbs.length; i++) {
		if ($("#breadcrumb").children().length>0) {
			if ($("#breadcrumb").children().length == 1) {
				$("#breadcrumb").append('<span><b>:</b></span>');
			} else {
				$("#breadcrumb").append('<span>&gt;</span>');
			}
		}
		$("#breadcrumb").append(crumbs[i]);
	}
	$("#breadcrumb").children().last().children().first().addClass('crumb_active');

	function add_header_border() {
		if ($(window).scrollTop() >= $('.page_header').height()-50) {
			$(".page_header").addClass("show_small");
			$(".atlas_nav").addClass("show_small");
		}
		else {
			$(".page_header").removeClass("show_small");
			$(".atlas_nav").removeClass("show_small");
		}
	}
	$(window).on("scroll", function() {
		add_header_border();
	});
	add_header_border();

	/*Fix for header overlap on anchored element*/
	function scroll_offset() {
		if ($(":target").length > 0) {
			setTimeout(function() {var pos = $(window).scrollTop(); $(window).scrollTop(pos-140); add_header_border();}, 0); //Header height offset -10
		} else if (window.location.hash && !!$(window.location.hash)[0]) {
			setTimeout(function() {var pos = $(window).scrollTop(); $(window).scrollTop(pos-140); add_header_border();}, 0); //Header height offset -10
		}
	}

	$(".menu a[href*='#'], .menufix a[href*='#'], .linkoffsetfix a[href*='#'], .tooltip a[href^='#']").not('.no_onpage_link, .colorbox, a[target*="_blank"]').addClass("onpage_link").on("click", function(e) {
		var str = $(this).attr('href');
		var id = str.substring(str.lastIndexOf('#')+1)
		//offset handled
		if($("[id='"+id+"'].anchor_offset").length != 0)
			return;
		if (id === 'menu_tissues') {
			return false;
		}
		// "Normalize" cross-browser mouse click event, below IE specific
		if (!e.which && e.button) {
			e.which = 0;
			if (e.button & 4) e.which = 2
		}
		if (e.ctrlKey || e.metaKey || e.which==2) {
			window.open(str, '_blank');
			return false;
		}
		e.stopPropagation();
		e.preventDefault();

		if ($("[id='"+id+"']").length > 0) {
			$("[id='"+id+"']")[0].scrollIntoView();
			scroll_offset();
		}
	});
});

addListener('load', init, window);
function init() {
	trRegister();
}

/* Tooltip wrappers (for old tooltip content, e.g. transcript image) */
$(function() {
	$('[onmouseover^=tooltip]').tooltip({
		track: true,
		tooltipClass: "tooltip",
		items: 'area',
		content: function() {
			return $(this).attr('onmouseover').replace(/tooltip\('(.*)'[^)]*\);/,  function(match, $1, $2, offset, original) { return $1; });
		},
	});
});
function tooltip(tip) {}
function exit() {}

function initUITooltip() {
	$(document).tooltip({
		track: true,
		classes: {
			"ui-tooltip": "tooltip commontooltip"
		},
		items: '[title]',
		content: function() {
			$(document).data('tooltip', $(this));
			return $(this).attr('title');
		},
		open: function (e, ui) {
			var fs_el = fullscreen_element();
			if (fs_el) {
				ui.tooltip.appendTo($(fs_el));
			}
			var tooltip = $(document).data('tooltip');
			tooltip.off('click', removeUITooltip);
			tooltip.on('click', removeUITooltip);
		},
		close: function (e, ui) {
			var tooltip = $(document).data('tooltip');
			removeUITooltip();
			tooltip.off('click', removeUITooltip);
		}
	});
}
function removeUITooltip() {
	$('.ui-tooltip.commontooltip').remove();
}

function fullscreen_element() {
	if (document.fullscreenElement) return document.fullscreenElement;
	if (document.webkitFullscreenElement) return document.webkitFullscreenElement;
	if (document.mozFullScreenElement) return document.mozFullScreenElement;
	return null;
}

//###########
//## TR hover
function trRegister(rootElement) {
	if (typeof rootElement === 'undefined') {
		rootElement = document;
	}
	var tbody = rootElement.getElementsByTagName('TBODY');
	for (var i=0; i<tbody.length; i++) {
		if (tbody[i].classList.contains('hover') || tbody[i].classList.contains('hover_rowspan')) {
			var tr = tbody[i].getElementsByTagName('TR');
			for (var j=0; j<tr.length; j++) {
				if (!tr[j].classList.contains('nohover')) {
					if (!tbody[i].classList.contains('hovernoclick')) {
						addListener('click', trClick, tr[j]);
					}
					addListener('mouseover', trOver, tr[j]);
					addListener('mouseout', trOut, tr[j]);
				}
			}
		}
	}
}
function getTr(e) {
	var trgt = eventTarget(e);
	while (trgt.tagName != 'TR') {
		trgt = trgt.parentNode;
	}
	return trgt;
}
function trClick(e) {
	//tempfix
	if (eventTarget(e) && typeof eventTarget(e).className == 'string' && eventTarget(e).className.indexOf('onpage_link') > -1 ) {
		return;
	}
	if (eventTarget(e) && eventTarget(e).tagName == 'A') {
		return;
	}
	
	// "Normalize" cross-browser mouse click event, below IE specific
	if (!e.which && e.button) {
		e.which = 0;
		if (e.button & 4) {
			e.which = 2;
		}
	}
  // Click link in current td if exists	
	var td_a = eventTarget(e).getElementsByTagName('A');
	if (td_a[0]) {
		//if class='roi_link' or 'organ_link', click link
		if (td_a[0].className.indexOf('roi_link') > -1 || td_a[0].className.indexOf('organ_link') > -1 || td_a[0].className.indexOf('onpage_link') > -1 ) {
			td_a[0].click();
		} else {
			if (e.ctrlKey || e.shiftKey || e.metaKey || e.which==2)  {
				window.open(td_a[0].href, '_blank');
			} else {
				document.location.href = td_a[0].href;
			}
		}
		trOut(e);
	}
	else {
		// Else find first td with link
		var tr_a = getTr(e).getElementsByTagName('A');
		if (tr_a.length) {
			var i = 0;
			while (tr_a[i] && (" " + tr_a[i].className + " ").indexOf(" no_tr_click ") > -1) {
				i++;
			}
			if (tr_a[i]!='') {
				if (tr_a[i].className.indexOf('roi_link') > -1 || tr_a[i].className.indexOf('organ_link') > -1) {
					tr_a[i].click();
				} else {
					if (e.ctrlKey || e.shiftKey || e.metaKey || e.which==2) {
						window.open(tr_a[i].href, '_blank');
					} else {
						document.location.href = tr_a[i].href;
					}
				}
			}
			trOut(e);
		}
	}
	e.preventDefault();
}
function trOver(e) {
	getTr(e).className += ' hover';
}
function trOut(e) {
	getTr(e).className = getTr(e).className.replace(/\shover/i, "");
}

//##########
//## Getters
function getElement(id) {
	if (document.getElementById) {
		var elem = document.getElementById(id);
		// Verify id attibute if IE
		if (elem && navigator.userAgent.match(/msie/i)) {
			//alert(elem);
			if (elem.attributes['id'].value == id) {
				return elem;
			} else {
				return getElementAll(id);
			}
		}
		return elem;
	} else {
		return getElementAll(id);
	}
}
function getElementAll(id) {
	for (var i=1; i<document.all[id].length; i++) {
		if (document.all[id][i].attributes['id'].value == id) {
			return document.all[id][i];
		}
	}
	return null;
}

// cookie statement
$(function() {
	$('#cookie_statement a.cookie_statement').on("click", function() {
		setCookie('cookie_statement', 1);
		$(this).closest('div').slideToggle('fast');
		return false;
	});
});

function setCookie(name, val, options) {
	var cookieOptions = {path:'/'};
	
	// Handle expires
	var allowed = false;
	var defaultExpires = 14;
	if (name === 'cookie_statement') {
		allowed = true;
		cookieOptions.expires = 365;
	} else if (Cookies.get('cookie_statement')) {
		allowed = true;
	}
	if (typeof options !== "undefined" && typeof options.expires === "undefined") {
		// If expires is set and not 0
		if (options.expires === 0 || allowed === false) {
			// Session cookie
		} else if (options.expires > 0) {
			cookieOptions.expires = options.expires;
		}
	} else if (allowed) {
		cookieOptions.expires = defaultExpires;
	}
	
	Cookies.set(name, val, cookieOptions);
}
function getCookie(name) {
	return Cookies.set(name);
}
function removeCookie(name) {
	Cookies.remove(name);
}

//##################
//## Event functions

function eventTarget(e) {
	var evt = e || window.event;
	var trgt = evt.target? evt.target : evt.srcElement;
	return trgt;
}

function addListener(evt, func, node) {
	if (!node) {
		node = document;
	}
	if (node.addEventListener) {
		node.addEventListener(evt, func, true);
	} else if (node.attachEvent) {
		node.attachEvent("on"+evt, func);
	}
}
function removeListener(evt, func, node) {
	if (!node) {
		node = document;
	}
	if (node.removeEventListener) {
    node.removeEventListener(evt, func, true);
  }
	else if (node.detachEvent) {
    node.detachEvent("on"+evt, func);
  }
}

function cancelDefault(e) {
	var evt = e || window.event;
	if (evt.preventDefault) {
		evt.preventDefault();
	}
	else {
		evt.cancelBubble = true;
		evt.returnValue = false;
		document.onselectstart = new Function('return false');
	}
}


function ga_event(event, eventData) {
	gtag('event', event, eventData);
}

//##################
//## Prototype funcs
String.prototype.trim = function() {
	return this.replace(/^\s+|\s+$/g, "");
};

/* Table sorting/float header */
if ($.tablesorter) {
	$.tablesorter.addParser({
		// set a unique id
		id: 'sortAttribute',
		is: function(s) {
			// return false so this parser is not auto detected
			return false;
		},
		format: function(value, table, cell) {
			// format your data for normalization
			return cell.getAttribute('sort');
		}/*,
		// set type, either numeric or text
		type: 'date'*/
	});
}
$.fn.HPAtablesorter = function() {
	if (!$(this).find('tbody tr').length) {
		return $(this); // Do not sort empty tables
	}
	var wdgt = [];
	var wdgtOpts = {};
	var hdrs = {};
	var sort = [];
	if ($(this).hasClass('zebra')) {
		wdgt.push('zebra');
	}
	if ($(this).hasClass('saveSort')) {
		wdgt.push('saveSort');
	}
	if ($(this).hasClass('floatheader')) {
		wdgt.push('stickyHeaders');
		wdgtOpts.stickyHeaders_offset = $(this).attr('stickyHeaders_offset')? $(this).attr('stickyHeaders_offset') : $('.page_header');
	}
	if ($(this).hasClass('filter')) {
		wdgt.push('filter');
		if ($(this).attr('filter_functions')) {
			wdgtOpts.filter_functions = eval($(this).attr('filter_functions'));
		}
	}
	// no sort
	var nosort = $(this).hasClass('sortable')? '.nosort' : '';
	$(this).find('thead tr th'+nosort).each(function() {
		hdrs[$(this).prevAll().length] = {sorter:false};
	});
	// sort attribute
	$(this).find('tbody tr:first-child td[sort]').each(function() {
		hdrs[$(this).prevAll().length] = {sorter:'sortAttribute'};
	});
	// initial sorting
	$(this).find('thead th.sort').each(function(i) {
		sort.push([$(this).prevAll().length, $(this).hasClass('desc')? 1:0]);
	});
	$(this).tablesorter({
		widgets: wdgt,
		headers: hdrs,
		sortList: sort,
		widgetOptions: wdgtOpts,
		cancelSelection: false,
	});
	return $(this);
};

$(function() {
	/* Table sorting/float header */
	$('table.sortable, table.zebra, table.floatheader').HPAtablesorter();
	/* Organ links */
	$(".organ_link").on('click', function() {
		var $pop = $(this).closest('tr').next('tr').find('div.tissuepop');
		$("div.tissuepop.selected").not($pop).removeClass("selected").slideFadeToggle();
		$pop.toggleClass("selected").slideFadeToggle();
		return false;
	});
		
	/* SlideToggle */
	$('body').on('click', 'div.slideToggle div', function() {
		if ($(this).hasClass('active')) {
			return;
		}
		$(this).siblings().removeClass('active');
		$(this).addClass('active').trigger('change');
	});
	
	$('.text_overflow').each(function() {
		if ($(this)[0].scrollHeight > parseInt($(this).height())+1) {
			$(this).data('originalHeight', $(this).height()).find('.text_fader, .text_fader_show').show();
		} else if ($(this)[0].scrollHeight == 0) {
			//always show button in this case and use css:max-height instead since text is hidden
			$(this).data('originalHeight', $(this).css('max-height')).find('.text_fader, .text_fader_show').show();
		}
	});
	$('.text_fader_show').on("click", function() {
		var $box = $(this).closest('.text_overflow');
		if ($(this).text() == 'Show all') {
			$box.animate({'max-height':($box[0].scrollHeight), 'padding-bottom':18}, 'fast').find('.text_fader').hide();
			$(this).text('Show less');
		} else {
			$box.animate({'max-height':$box.data('originalHeight'), 'padding-bottom':0}, 'fast').find('.text_fader').show();
			$(this).text('Show all');
		}
	});
	/* Table row toggle */
	$('body').on('click', '.show_hidden', function() {
			var $tbody = $(this).closest('table').find('tbody:first');
			if (!$(this).data('shown')) {
				$(this).data('shown', $tbody.find('tr:visible').length-1);
			}
			if ($(this).hasClass('show')) {
				$(this).removeClass('show');
				$tbody.find('tr:gt('+$(this).data('shown')+')').not($(this).closest('tr')).addClass('hidden');
				$(document).scrollTop($(this).closest('table').offset().top-110);
			} else {
				$(this).addClass('show');
				$tbody.find('tr').removeClass('hidden');
			}
			$(this).closest('table').trigger('update', [ true ]);
	});
	
	initItext();

	var loc_hash = window.location.hash;
	$("#sidemenu span a").each(function() {
		var hasharr = ($(this).attr("href") || "").match("#(.*)"); // some menu links have no href (e.g. organ buttons in the evolutionary tissue menu)
		if (hasharr && hasharr.length) {
			var hash = hasharr[0];
			if (hash == loc_hash || (loc_hash == "" && hash == "#top")) {
				sideMenu(hash.replace('#', ''));
			}
			$(hash).not('.tissue_menu').addClass("menutarget");
		}
	});
	$(window).on('scroll', (function() {
		var offset = 10;
		var lastMenuId = $('.menutarget').last().attr('id');
		return function() {
			var id;
			$('.menutarget').each(function() {
				if ($(window).scrollTop()+offset >= $(this).offset().top) {
					id = $(this).attr('id');
				}
			});
			// set last if scrolled down to the bottom
			if ($(window).scrollTop() + $(window).height() >= ($(document).height()-1)) {
				id = lastMenuId;
			}
			sideMenu(id);
		};
	})()).trigger('scroll');
	
	function sideMenu(id) {
		if (typeof id != 'undefined' && $('#sidemenu').data('id') != id) {
			$('#sidemenu').data('id', id).find('span').removeClass('active').find('a[href*="#'+ id +'"]').closest("span").addClass('active');
		}
	}
});
var itextinited = false;
/*I-texts*/
function initItext(el) {
	if (typeof el === 'undefined') {
		el = document;
	}
	$(el).find('.hastip').tooltip({
		position: { my: "left top+15", at: "left bottom", collision: "none" },
		disabled: true,
		classes: {"ui-tooltip": "hastip tooltip"},
		items: '.hastip',
		content: function() {
			return $("#help_"+$(this).data('helpid')).html();
		},
		close: function() {
			$(this).tooltip('disable');
		},
		open: function() {
			console.log('open called');
			var $el = $(this);
			var id = $el.data('helpid');
			var name = $el.text().slice(0, -1);
			ga_event('help', {'element':id+' '+name});
			$(document).on('click', function(e) {
				if (!$el.is(e.target) && !$el.has(e.target).length && !$(e.target).hasClass('ui-tooltip-content')) {
					$el.tooltip('close');
				}
			});
			$(document).on("keyup", function(e) {
				if (e.which == 27) {
					$el.tooltip('close');
				}
			});
			$(".tooltip a.help_edit").on("click", function() {
				if (!itextinited) {
					window.addEventListener('message', function(event) {
						if (event.origin.match(/http(s)*:\/\/[a-z.]+proteinatlas\.org/)) {
							if (event.data.response === 'term_saved' || event.data.response === 'term_discarded' || event.data.response === 'term_locked') {
								document.location.reload();
							} else {
								var helpDiv = $("#help_" + event.data.term_id);
								helpDiv.find(".helpText").html(event.data.text);
								helpDiv.find(".helpURL").attr('href', event.data.url);
								$("#"+$el.data('uiTooltipId')+" .helpText").html(event.data.text);
								$("#"+$el.data('uiTooltipId')+" .helpURL").attr('href', event.data.url);
							}
						}
					});
					itextinited = true;
				}
				window.open($(this).attr('data-link'), 'editHelpText', 'width=1000,height=700,resizable=1,scrollbars=1');
				return false;
			});
		},
	}).on('click', function (e) {
		$(this).tooltip('enable').tooltip('open').off("focusout mouseleave mouseenter");
		e.preventDefault();
	});
}

function goToPrest(id) {
	if (document.location.href.indexOf('/antibody') == -1) {
		document.location.href = document.location.href.replace(document.location.hash,"")+'/antibody';
	}
}

function getSlideToggle(options) {
	let $div = $('<div class="slideToggle"></div>')
	for (let o in options) {
		if (!options.hasOwnProperty(o)) {
			continue;
		}
		let $d = $('<div></div>')
		if (options[o].width) $d.css('width', options[o].width+'px');
		if (options[o].class) $d.attr('class', options[o].class);
		if (options[o].onchange) $d.attr('onchange', options[o].onchange);
		if (options[o].active) $d.addClass('active');
		$d.text(o);
		$div.append($d);
	}
	return $div;
}

function getHighlightColor(color) {
	var r = color.match(/(\d+),\s*(\d+),\s*(\d+)/i);
	for (var i = 1; i < 4; i++) {
		r[i] = Math.round(r[i] * 1.2);
	}
	return r;
}
$.fn.slideFadeToggle = function(easing, callback) {
    return this.animate({ opacity: 'toggle', height: 'toggle' }, "fast", easing, callback);
};

String.prototype.ucfirst = function() {
	return this.charAt(0).toUpperCase() + this.slice(1);
};

// Polyfill like function for history.replaceState()
(function(namespace) { // Closure to protect local variable "var hash"
	if ('replaceState' in history) { // Yay, supported!
		namespace.replaceHash = function(newhash) {
			if (('' + newhash).charAt(0) !== '#') {
				newhash = '#' + newhash;
			}
			history.replaceState('', '', newhash);
		};
	} else {
		var hash = location.hash;
		namespace.replaceHash = function(newhash) {
			if (location.hash !== hash) {
				history.back();
			}
			location.hash = newhash;
		};
	}
}(history));

/*
Search functionality
 */
// eslint-disable-next-line no-use-before-define
var geneFilters = geneFilters || {
	location: undefined,
	genes: undefined,
	searchString: '',
};
$(function() {
	// Search form
	$('.searchForm').on('submit', function() {
		var query = encodeURIComponent(getSearchMainJqElem(this).find('.searchQuery').val()).replace(/%20/g, "+").replace(/%3A/g, ":").replace(/%3B/g, ";").replace(/\r|\n/g, " ").replace(/\s+/g, " ").trim();
		window.location.href = '/search/'+query;
		return false;
	});
	// Toggle fields
	$('.fieldsForm').on('toggleFields', function() {
		var mainElem = getSearchMainJqElem(this);
		var currentSrch = mainElem.find('.searchQuery').prop('disabled', !$(this).is(':visible')).val();
		mainElem.find('.searchAnd').val(currentSrch?'AND':'').selectmenu("refresh");
		mainElem.find('.fieldsForm').toggle();
	});
	// Field link
	$('#fieldsLink, .fieldsLink').on('click', function() {
		var savedSearchDisplay = $('.saved_search_results');
		var mainElem = getSearchMainJqElem(this);
		if ((mainElem.find('.fieldsForm').is(':visible')) && (savedSearchDisplay.html() && savedSearchDisplay.html().length > 30)) {
			savedSearchDisplay.show();
		} else {
			savedSearchDisplay.hide();
		}
		mainElem.find('.fieldsForm').trigger('toggleFields');
		ga_event('search_fields_show');
		return false;
	});
	$('select.mainSearchField').on('selectmenuchange', function() {
		var mainElem = getSearchMainJqElem(this);
		mainElem.find('.subSearchField').addClass('hidden').filter('[data-id="'+$(this).val()+'"]').removeClass('hidden');
	}).trigger('selectmenuchange');

	$('.fieldsForm').each(function() {
		var mainElem = getSearchMainJqElem(this);
		var appendElem = '#' + mainElem.attr('id') + " .fieldsForm";
		// Selects
		$(this).find('.searchAnd').selectmenu({
			appendTo: appendElem,
			width: 72,
			position: {
				collision: 'flip',
			},
		});
		$(this).find('.dropselect:not(.searchAnd)').selectmenu({
			appendTo: appendElem,
			width: 180,
			position: {
				collision: 'flip',
			},
		});
		// Multi selects
		$(this).find('.dropcheck').multiselect({
			header: false,
			selectedList: 1,
			appendTo: appendElem,
			buttonWidth: '180px',
			menuWidth: 'auto',
			menuHeight: '365px',
			position: {
				collision: 'flip',
			},
		});
		$(this).find('.dropfilter').multiselect({
			appendTo: appendElem,
			menuWidth: 'auto',
			menuHeight: '365px',
			position: {
				collision: 'flip',
			},
		}).multiselectfilter();
	});

	// Sub selects
	$('.fieldsForm select[subselect]').on('selectmenuchange change', function() {
		var mainElem = getSearchMainJqElem(this);
		var field = $(this).closest('.subSearchField').attr('data-id');
		var input = $(this).attr('data-id');
		var term = $(this).val() ?? '';
		var prntQuery = '';
		var $parent = $('[subselect='+input+']');
		if ($parent.length) {
			prntQuery = '&parentField='+$parent.attr('data-id')+'&parentValue='+$parent.val();
		}
		var $el = mainElem.find('[data-id="'+$(this).attr('subselect')+'"]');
		$.get("/search_ajax.php?field="+field+"&input="+input+"&term="+term + prntQuery, function(response) {
			if ($el.is('.dropfilter, .dropcheck')) {
				if (response) {
					$el.html(response).multiselect("refresh").trigger('selectmenuchange').closest('div').removeClass('hidden');
				} else {
					$el.html('').val('').multiselect("refresh").trigger('selectmenuchange').closest('div').addClass('hidden');
				}
			} else {
				if (response) {
					$el.html(response).selectmenu("refresh").trigger('selectmenuchange').closest('div').removeClass('hidden');
				} else {
					$el.html('').val('').selectmenu("refresh").trigger('selectmenuchange').closest('div').addClass('hidden');
				}
			}
		});
	});
	// Autocomplete
	$(".fieldsForm .autocomplete").each(function() {
		var field = $(this).closest('.subSearchField').attr('data-id');
		var input = $(this).attr('data-id');
		var mainElem = getSearchMainJqElem(this);
		$(this).autocomplete({
			appendTo: '#' + mainElem.attr("id") + " .fieldsForm",
			source: "/search_ajax.php?field="+field+"&input="+input,
		});
	});
	// Add field search
	$(".fieldsAdd").on('click', function() {
		var mainElem = getSearchMainJqElem(this);
		var currentSrch = mainElem.find('input.searchQuery').val();
		var conds = [];
		mainElem.find('.fieldsForm .subSearchField:visible').find('select, input[type=text]').each(function() {
			if ($(this).val() && $(this).val().length) {
				conds.push($(this).val());
			}
		});

		var conditions = conds.join(';').trim();
		if (!conditions) {
			alert('No condition set.');
			return false;
		}
		var updatedSrch = currentSrch+' '+mainElem.find('select.searchAnd').val()+' '+mainElem.find('select.mainSearchField').val()+':'+conditions;
		mainElem.find('.searchQuery').val(updatedSrch.trim());
		mainElem.find(".fieldsCancel").trigger('click');
		$(this).closest('form').trigger('reset');
		mainElem.find('select.mainSearchField').selectmenu("refresh").trigger('selectmenuchange');
		return false;
	});
	// Cancel
	$(".fieldsCancel").on('click', function() {
		var mainElem = getSearchMainJqElem(this);
		mainElem.find('.fieldsForm').trigger('toggleFields');
		return false;
	});

	//localStorage with gene_ids and keys to navigate prev/next search result
	var saved_search_genes = JSON.parse(localStorage.getItem('saved_search_genes'));
	var current_gene_id = $(".atlas_header").attr('gene_id');
	if(current_gene_id && saved_search_genes) {
		if(!saved_search_genes[current_gene_id]) {
			var current_key = 0;
		} else {
			var current_key = eval(saved_search_genes[current_gene_id]);
		}
		var saved_search_keys = JSON.parse(localStorage.getItem('saved_search_keys'));
		var genes = [];
		var saved_keys_length = Object.keys(saved_search_keys).length;
		if(saved_keys_length>0) {
			$(".saved_search_results").show("fade");
			if(current_key>1) genes.push(saved_search_keys[(current_key-2)+'']);
			if(current_key>0) genes.push(saved_search_keys[(current_key-1)+'']);
			genes.push(saved_search_keys[current_key+'']);
			if(current_key<saved_keys_length-1) genes.push(saved_search_keys[(current_key+1)+'']);
			if(current_key<saved_keys_length-2) genes.push(saved_search_keys[(current_key+2)+'']);
			var current_url = window.location.pathname;
			$.get("/saved_search_result_ajax.php?gene_ids="+genes.join(','), function(response) {
				var $search_urls = [];
				var atlas = '';
				if (response) {
					var gene_data = JSON.parse(response);
					$.each(gene_data, function(index, value) {
						if (current_url.match(value[1]+'')) {
							$search_urls.push('<b>'+value[0]+'</b>');
						} else {
							var suffix = current_url.match(/ENSG[0-9]+\-[a-zA-Z0-9\.-]+\/(.*)/);
							if (suffix) atlas = suffix[1];
							if (atlas) atlas = "/"+atlas;
							$search_urls.push("<a href='/"+value[1]+"-"+value[0]+atlas+"'>"+value[0]+'</a>');
						}
					})
					$(".saved_search_results span").html(' <p>('+saved_keys_length+' genes):</p> '+(current_key>2?'... ':'')+$search_urls.join(' | ')+(current_key<(saved_keys_length-3)?' ...':''));
				}
			});
		}
	}


	/* ## FILTER FUNCTIONS */
	$('#geneFilterToggle').on('click', function() {
		var filterDiv = $('#filterPlacement.genes');
		filterDiv.toggle();
		var isFilterVisible = filterDiv.is(':visible');
		$('#showFilter').toggleClass('visible');
		return false;
	});

	$('#filterGenes .searchQuery').on('change, keyup', function() {
		if ($(this).val() === geneFilters.searchString) {
			$(this).removeClass('searchChanged');
		} else {
			$(this).addClass('searchChanged');
		}
	}).on('keypress', function(e) {
		var code = e.keyCode || e.which;
		if (code === 13) {
			$('#filterGenesButton').trigger('click');
			e.preventDefault();
			return false;
		}
		return true;
	}).trigger('change');
	$('.filterExample').on('click', function() {
		var str = $(this).attr('data-example');
		$(this).parents('.searchDisplay').first().find('.searchQuery').val(decodeURIComponent(str.replace(/\+/g, ' ')));
		$('#filterGenesButton').trigger('click');
	});
	$('#filterGenesButton').on('click', function() {
		var searchInput = $('#filterGenes .searchQuery');
		var query = searchInput.val();
		if (query) {
			history.replaceHash('#search_'+ query);
		}
		$.get({
			url: '/search_ajax.php',
			data: {
				geneList: 1,
				search: query,
			}
		}).done(function(data) {
			// set geneList
			if (data.genes) {
				geneFilters.genes = data.genes;
			}
			geneFilters.searchString = query;
			searchInput.trigger('change');
			$('#filterGenes').trigger('change');
		});
	});
	$('#filterGenesReset').on('click', function() {
		geneFilters.genes = undefined;
		$('#filterGenes .searchQuery').val('').trigger('change');
		$('#filterGenes').trigger('change');
	});
	$('#filterGenesSearch').on('click', function() {
		$('#filterGenes .searchQuery').trigger('submit');
	});

	if (location.hash && location.hash.startsWith('#search_')) {
		var hashValue = location.hash.replace('#search_', '');
		if (hashValue) {
			$('#filterGenes .searchQuery').val(decodeURIComponent(hashValue));
			$('#filterGenesButton, #geneFilterToggle').trigger('click');
		}
	}


	//####################
	//## Custom download
	$("#toggleDownloadLink").on("click", function() {
		toggleDownloadForm();
		ga_event('custom_download');
		return false;
	});

	$(".customDownloadCopy").on("click", function() {
		copyToClipboard($(this).siblings(".downloadString").val());
		var value = $(this).html();
		$(this).text("Copied!");
		var that = $(this);
		setTimeout(function() {
			that.text(value);
		}, 1000);
	});

	updateCustomURL();
	$("#customDownload input").on("change", function() {
		updateCustomURL();
	});

	$("#customDownload a.openlink").on("click", function() {
		var name = $(this).attr("data-name");
		var groupDiv = $("#customDownload div#" + name);
		groupDiv.toggle();
		$(this).toggleClass('show');
		$(this).html(groupDiv.is(":visible") ? "Close" : "Expand");
	});
	$("#customDownload input.toggleAll").on("change", function() {
		var name = $(this).attr("name");
		$(this).parents(".downloadClass").find(".downloadClassItems input").prop('checked', $(this).prop('checked'));
		updateCustomURL();
	});
	$('#customDownload div.downloadClassItems input').on("change", function() {
		var itemParent = $(this).parents("div.downloadClassItems");
		var check = $(this).parents("div.downloadClass").find("input.toggleAll");
		if (itemParent.find('input:checked').length === 0) {
			check.
			prop("indeterminate", false).
			prop('checked', false);
		} else if (itemParent.find('input:not(:checked)').length === 0) {
			check.
			prop("indeterminate", false).
			prop('checked', true);
		} else {
			check.
			prop("indeterminate", true);
		}
		updateCustomURL();
	}).trigger("change");

	//####################
	//## Show hide columns
	$("#toggleColumnLink").on("click", function() {
		toggleColumnForm();
		ga_event('show_hide_columns');
		return false;
	});

	//####################
	//## Custom reports
	$("#toggleReportLink").on("click", function() {
		toggleReportForm();
		ga_event('custom_report');
		return false;
	});

	$("#customReport a.openlink").on("click", function() {
		var name = $(this).attr("data-name");
		var groupDiv = $("#customReport div#" + name);
		groupDiv.toggle();
		$(this).toggleClass('show');
		$(this).html(groupDiv.is(":visible") ? "Close" : "Expand");
	});
	$("#customReport input.toggleAll").on("change", function() {
		var name = $(this).attr("name");
		$(this).parents(".downloadClass").find(".downloadClassItems input").prop('checked', $(this).prop('checked'));
		updateReportURL();
	});
	$('#customReport div.downloadClassItems input').on("change", function() {
		var itemParent = $(this).parents("div.downloadClassItems");
		var check = $(this).parents("div.downloadClass").find("input.toggleAll");
		if (itemParent.find('input:checked').length === 0) {
			check.
			prop("indeterminate", false).
			prop('checked', false);
		} else if (itemParent.find('input:not(:checked)').length === 0) {
			check.
			prop("indeterminate", false).
			prop('checked', true);
		} else {
			check.
			prop("indeterminate", true);
		}
		updateReportURL();
	}).trigger("change");
	$("#customReport input:radio").on("change", function() {
		updateReportURL();
	});

	$('.reportType').on('change', function() {
		let $el = $('.reportType:checked');
		if ($el.attr('2nd_dataset')==1) {
			$('#2nd_dataset').removeClass('hidden');
		}
		else {
			$('#2nd_dataset').addClass('hidden').find('input').prop('checked', false).trigger('change');
		}
	}).filter(':checked').trigger('change');
});

function getSearchMainJqElem(elem) {
	return $(elem).closest('.searchDisplay');
}
function hideColumn(col, el) {
	var cols = getCookie('columns').split(',');
	var newCols = [];
	for (var i in cols) {
		if (cols[i] != col) newCols.push(cols[i]);
	}
	setCookie('columns', newCols.join(','));
	var $th = $(el).closest('th.column');
	var idx = $th.closest('tr').children().index($th)+1;
	$('#searchResult, .searchResult').find("th.column:nth-child(" +idx+ ")").remove();
	$('.searchResult').find("td:nth-child(" +idx+ ")").remove();
	$('input#'+col).removeAttr('checked').prop('checked', false);
}
function updateReportURL() {
	var searchString = $(".searchQuery").val();
	var arr = [];
	var units = {};
	$("#customReport input:checkbox:checked").each(function() {
		var abbr = $(this).attr("data-abbr");
		if (typeof abbr !== "undefined" && abbr !== "") {
			arr.push($(this).attr("data-abbr"));
			units[$(this).attr("unit")] = 1;
		}
	});
	var host;
	if (!window.location.origin) {
		host = window.location.protocol + "//" + window.location.hostname + (window.location.port ? ':' + window.location.port: '');
	} else {
		host = window.location.origin;
	}
	var url = host + "/search_result.php?query1="+encodeURIComponent(searchString)+"&columns="+arr.map(function(val){return encodeURIComponent(val);}).join(",");
	var report = $(".reportType:checked").val();
	var url2 = url+"&report=" + report;
	$("#customReportButton").attr("href", url2);
	units = Object.keys(units);
	$('#customReportWarning').html(units.length>1?'Warning: Data sets with different units selected ('+units.join(', ')+')':'');
}

//####################
//## Page links
function page_link(e, inpt, current_page, last_page, url) {
	if (e.keyCode==13) {
		if (inpt.value > 0 && inpt.value <= last_page) {
			document.location.href = url+'/'+inpt.value;
		}
		else {
			inpt.value = current_page;
		}
	}
}

function copyToClipboard(text) {
	// From https://github.com/feross/clipboard-copy/blob/master/index.js
	// Put the text to copy into a <span>
	var span = document.createElement('span');
	span.textContent = text;

	// Preserve consecutive spaces and newlines
	span.style.whiteSpace = 'pre';

	// Add the <span> to the page
	document.body.appendChild(span);

	// Make a selection object representing the range of text selected by the user
	var selection = window.getSelection();
	var range = window.document.createRange();
	selection.removeAllRanges();
	range.selectNode(span);
	selection.addRange(range);

	// Copy text to the clipboard
	try {
		window.document.execCommand('copy');
	} catch (err) {
		console.log('error', err);
	}

	// Cleanup
	selection.removeAllRanges();
	window.document.body.removeChild(span);
}

function updateCustomURL() {
	var searchString = $(".searchQuery").val();
	var arr = [];
	$("#customDownload input:checkbox:checked").each(function() {
		var abbr = $(this).attr("data-abbr");
		if (typeof abbr !== "undefined" && abbr !== "") {
			arr.push($(this).attr("data-abbr"));
		}
	});
	var host;
	if (!window.location.origin) {
		host = window.location.protocol + "//" + window.location.hostname + (window.location.port ? ':' + window.location.port: '');
	} else {
		host = window.location.origin;
	}
	var url = host + "/api/search_download.php?search="+encodeURIComponent(searchString)+"&columns="+arr.map(function(val){return encodeURIComponent(val);}).join(",")+"&compress=no";
	$(".downloadString").each(function() {
		var format = $(this).parent(".formatGroup").attr("data-format");
		var url2 = url+"&format=" + format;
		$(this).val(url2);
		var url3 = url2+"&download=yes";
		$(this).siblings(".customDownload").attr("href", url3);
	});
}
function toggleColumnForm() {
	if ($("#customDownload").is(":visible")) {
		$('#toggleDownloadLink').trigger('click');
	}
	if ($("#customReport").is(":visible")) {
		$('#toggleReportLink').trigger('click');
	}
	$("#show_hide_columns")[0].reset();
	$("#toggleColumnLink").toggleClass("show");
	$("#showHideColumns").slideToggle("fast");
}
function showHideColumns(frm) {
	var cols = [];
	$(frm).find('input').each(function() {
		if ($(this).is(':checked')) cols.push($(this).attr('id'));
	});
	setCookie('columns', cols.join(','));
	$('#search .searchForm').trigger("submit");
}
function defaultColumns(frm) {
	var cols = [];
	$(frm).find('input').each(function() {
		if ($(this).is('[default]')) {
			$(this).prop('checked', true);
			cols.push($(this).attr('id'));
		}
		else $(this).prop('checked', false);
	});
	setCookie('columns', cols.join(','));
}
function toggleDownloadForm() {
	if ($("#showHideColumns").is(":visible")) {
		$('#toggleColumnLink').trigger('click');
	}
	if ($("#customReport").is(":visible")) {
		$('#toggleReportLink').trigger('click');
	}
	$("#toggleDownloadLink").toggleClass("show");
	$("#customDownload").slideToggle("fast");
}
function toggleReportForm() {
	if ($("#customDownload").is(":visible")) {
		$('#toggleDownloadLink').trigger('click');
	}
	if ($("#showHideColumns").is(":visible")) {
		$('#toggleColumnLink').trigger('click');
	}
	$("#toggleReportLink").toggleClass("show");
	$("#customReport").slideToggle("fast");
}
